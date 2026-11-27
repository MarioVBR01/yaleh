/**
 * @file StudioColumn.tsx
 * @description Columna "Estudio" (brief, secciones 5.2 y 7.3): resumen, cuestionario, tarjetas,
 * informe, mapa mental, tabla de datos, infografía y presentación (.pptx) generados por la IA
 * (los cuatro últimos: ORION #18), y el recuadro de notas.
 * Los resultados se guardan en Firestore (studyItems) cuando hay cuenta.
 * Sin conexión, el modelo local (si está instalado) hace todo menos la presentación, en versión corta
 * (revisión 1.8 y ORION #17). Sin asistente: "Disponible próximamente"; las notas funcionan.
 * Diseño (ORION #35): las 8 herramientas en dos columnas con ícono naranja (sin conexión, solo las del
 * asistente sin conexión), debajo "Generado en esta sesión" y las notas abajo de todo.
 * Cada resultado se abre en el visor (StudioViewer), que reemplaza a las herramientas y a la lista
 * mientras está abierto y puede expandirse a todo el ancho del espacio de trabajo.
 */

import { useState } from 'react';
import { ChevronRight, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { describeAIError } from '../ai/errors';
import type { AssistantProvider } from '../ai/provider';
import { STUDY_LABELS, type StudyKind } from '../ai/study-items';
import { useSourceTexts } from '../ai/useSourceTexts';
import { getWorkspaceStore, newId } from '../data/workspace';
import { useAssistant, useModeFlags } from '../lib/mode';
import AIUnavailable, { AssistantBadge, LocalSlowNotice } from './AIUnavailable';
import NotesBox from './NotesBox';
import StudioViewer from './StudioViewer';
import { useStudioViewer } from './studio-viewer';
import { ACTIONS, itemDetail, STUDY_ICONS, timeAgo, type StudyItem } from './study-meta';

export default function StudioColumn() {
  const { assistant } = useModeFlags();
  const provider = useAssistant();
  const { setExpanded } = useStudioViewer();
  const [items, setItems] = useState<StudyItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = items.find(item => item.id === openId) ?? null;

  /** Al volver a Estudio el visor también se contrae: las tres columnas vuelven. */
  const back = () => {
    setOpenId(null);
    setExpanded(false);
  };

  if (open) return <StudioViewer item={open} onBack={back} />;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-center gap-2.5 px-[18px] pt-4 pb-3">
        <h2 className="font-display text-[17px] font-bold text-ink flex items-center gap-2 flex-1">
          Estudio {provider && <AssistantBadge label={provider.label} local={provider.kind === 'local'} />}
        </h2>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 pb-3.5">
        {provider ? (
          <StudyTools provider={provider} items={items} setItems={setItems} onOpen={setOpenId} />
        ) : (
          <AIUnavailable compact reason={assistant.kind === 'none' ? assistant.reason : undefined} />
        )}
      </div>
      <NotesBox />
    </div>
  );
}

interface StudyToolsProps {
  provider: AssistantProvider;
  items: StudyItem[];
  setItems: React.Dispatch<React.SetStateAction<StudyItem[]>>;
  onOpen: (id: string) => void;
}

function StudyTools({ provider, items, setItems, onOpen }: StudyToolsProps) {
  const { state, logActivity } = useApp();
  const { load, count } = useSourceTexts();
  const [busy, setBusy] = useState<StudyKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tokens, setTokens] = useState(0);

  const generate = async (kind: StudyKind) => {
    setBusy(kind);
    setError(null);
    setTokens(0);
    try {
      const content = await provider.study(kind, { loadSources: load, workspaceId: state.workspaceId }, setTokens);
      const item = { id: newId(), content, createdAt: Date.now() };
      setItems(prev => [item, ...prev]);
      // Recién generado: se abre solo en el visor, como en NotebookLM.
      onOpen(item.id);
      logActivity({ type: 'tool', label: `${STUDY_LABELS[kind]} generado`, icon: '✨' });
      getWorkspaceStore(state)
        ?.saveStudyItem({ id: item.id, kind, content: content.data })
        .catch(err => console.warn('No se pudo guardar el resultado:', err));
    } catch (err) {
      console.error(`No se pudo generar ${kind}:`, err);
      setError(describeAIError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Sin conexión, solo las herramientas que hace el asistente sin conexión (alcance del 2026-10-13). */}
      <div className="grid grid-cols-2 gap-2">
        {ACTIONS.filter(a => provider.supports(a.kind)).map(({ kind, label, icon: Icon }) => (
          <button
            key={kind}
            onClick={() => void generate(kind)}
            disabled={busy !== null || count === 0}
            className="flex items-center gap-2.5 px-3 py-[11px] rounded-xl border border-line bg-canvas text-[13px] text-ink text-left hover:border-accent disabled:opacity-50 disabled:hover:border-line"
          >
            {busy === kind ? <Loader2 size={17} className="animate-spin text-accent-soft" /> : <Icon size={17} className="text-accent-soft flex-shrink-0" />}
            {label}
          </button>
        ))}
      </div>
      {count === 0 && <p className="text-ink-subtle text-[11px]">Agrega una fuente para generar material de estudio.</p>}
      {provider.kind === 'local' && (
        <>
          <LocalSlowNotice />
          <p className="text-ink-subtle text-[11px]">Con IA Local, en versión corta: resumen, 5 tarjetas, 5 preguntas, informe de una página, mapa mental, tabla e infografía. La presentación solo está en la sesión en línea.</p>
        </>
      )}
      {busy && provider.kind === 'local' && (
        <p className="text-ink-muted text-[11px] flex items-center gap-2" aria-live="polite">
          <Loader2 size={12} className="animate-spin" />
          Generando en este equipo… {tokens > 0 ? `${tokens} tokens` : 'leyendo las fuentes'}
        </p>
      )}
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
      {items.length > 0 && (
        <>
          <p className="text-[11px] tracking-[0.08em] uppercase text-ink-muted mx-1 mt-1.5">Generado en esta sesión</p>
          <ul className="space-y-1">
            {items.map(item => (
              <StudyRow key={item.id} item={item} onOpen={() => onOpen(item.id)} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Fila compacta de la lista: un clic abre el resultado en el visor. */
function StudyRow({ item, onOpen }: { item: StudyItem; onOpen: () => void }) {
  const Icon = STUDY_ICONS[item.content.kind];
  const detail = itemDetail(item.content);
  return (
    <li>
      <button
        onClick={onOpen}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-raised text-left hover:ring-1 hover:ring-accent/50"
        data-testid="study-item"
      >
        <Icon size={17} className="text-accent-soft flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] text-ink truncate">{STUDY_LABELS[item.content.kind]}</span>
          <small className="block text-[11.5px] text-ink-muted font-mono">
            {detail ? `${detail} · ` : ''}
            {timeAgo(item.createdAt)}
          </small>
        </span>
        <ChevronRight size={14} className="text-ink-subtle flex-shrink-0" />
      </button>
    </li>
  );
}
