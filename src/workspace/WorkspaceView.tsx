/**
 * @file WorkspaceView.tsx
 * @description Vista principal estilo NotebookLM (brief, sección 5.2):
 * Fuentes · Chat · Estudio. En pantallas angostas las columnas pasan a pestañas.
 * Reemplaza al Dashboard del MVP. Solo existe en el kiosko del escritorio (revisión 1.6).
 * Con el visor de Estudio expandido, Estudio ocupa todo el ancho: Fuentes y Chat se ocultan con
 * CSS pero siguen montados, así una respuesta del chat a medio escribir no se pierde.
 */

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, MessageSquare, FileText } from 'lucide-react';
import ChatColumn from './ChatColumn';
import SourcesColumn from './SourcesColumn';
import StudioColumn from './StudioColumn';
import { StudioViewerProvider, useWideScreen } from './studio-viewer';

type Column = 'sources' | 'chat' | 'studio';

const COLUMNS: { id: Column; label: string; icon: typeof FileText }[] = [
  { id: 'sources', label: 'Fuentes', icon: FileText },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'studio', label: 'Estudio', icon: BookOpen },
];

const PANEL = 'flex-col min-h-0 bg-surface border border-line rounded-2xl overflow-hidden';

export default function WorkspaceView() {
  const [active, setActive] = useState<Column>('chat');
  const [expanded, setExpanded] = useState(false);
  const wide = useWideScreen();

  // En pantallas angostas las columnas son pestañas: el visor ya ocupa todo el ancho.
  useEffect(() => {
    if (!wide) setExpanded(false);
  }, [wide]);

  const viewer = useMemo(() => ({ expanded, setExpanded, canExpand: wide }), [expanded, wide]);

  /**
   * En pantallas anchas se ven las tres columnas; en angostas, solo la pestaña activa.
   * Con el visor expandido, Fuentes y Chat quedan con `display:none` (siguen montados).
   */
  const panel = (column: Column) => {
    if (expanded) return `${column === 'studio' ? 'flex' : 'hidden'} ${PANEL}`;
    return `${active === column ? 'flex' : 'hidden lg:flex'} ${PANEL}`;
  };

  return (
    <StudioViewerProvider value={viewer}>
      <div className="h-full flex flex-col bg-canvas">

        <nav className="lg:hidden flex gap-1 px-3 pt-3" role="tablist" aria-label="Columnas del espacio de trabajo">
          {COLUMNS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={active === id}
              onClick={() => setActive(id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium ${
                active === id ? 'bg-surface-raised text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </nav>

        <div
          className={`flex-1 min-h-0 grid grid-cols-1 gap-4 px-3 lg:px-6 pt-4 pb-5 ${
            expanded ? '' : 'lg:grid-cols-[minmax(220px,280px)_minmax(0,1fr)_minmax(280px,340px)]'
          }`}
          data-testid="workspace-grid"
        >
          <section aria-label="Fuentes" className={panel('sources')}>
            <SourcesColumn />
          </section>
          <section aria-label="Chat" className={panel('chat')}>
            <ChatColumn />
          </section>
          {/* `layout`: el ancho de Estudio crece y se contrae con una transición suave. */}
          <motion.section layout aria-label="Estudio" className={panel('studio')}>
            <StudioColumn />
          </motion.section>
        </div>
      </div>
    </StudioViewerProvider>
  );
}
