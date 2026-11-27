/**
 * @file StudioViewer.tsx
 * @description Visor de un resultado de Estudio (como en NotebookLM): reemplaza a las herramientas
 * y a la lista mientras está abierto. En el encabezado van "←", el ícono y el título del resultado,
 * su detalle, las acciones de ese tipo y el botón para expandir el visor a todo el ancho del
 * espacio de trabajo. Las notas se pliegan en una barra al pie.
 */

import { useState } from 'react';
import { ArrowLeft, Check, Copy, Maximize2, Minimize2 } from 'lucide-react';
import type { StudyContent } from '../ai/study-items';
import Markdown from './Markdown';
import NotesBox from './NotesBox';
import { Flashcards, Quiz } from './StudyPractice';
import { PptxDownloadButton, Presentation } from './SlideDeck';
import MindMapTree from './MindMapTree';
import { DataTable, Infographic } from './StudyVisuals';
import { copyTextFor, itemDetail, itemTitle, STUDY_ICONS, timeAgo, type StudyItem } from './study-meta';
import { useStudioViewer, useStudyKeys } from './studio-viewer';

/** Resumen e informe se leen: medida de lectura (~72 caracteres por línea). El resto, hasta 1 100 px. */
const READING_KINDS: StudyContent['kind'][] = ['summary', 'report'];

const HEADER_BUTTON =
  'flex items-center gap-1 h-7 px-2 rounded-lg border border-line text-[11.5px] text-ink-soft hover:text-ink hover:border-line-strong disabled:opacity-50 flex-shrink-0 whitespace-nowrap';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('No se pudo copiar:', err);
    }
  };
  return (
    <button onClick={() => void copy()} className={HEADER_BUTTON} title="Copiar al portapapeles">
      {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copiado' : 'Copiar'}
    </button>
  );
}

export default function StudioViewer({ item, onBack }: { item: StudyItem; onBack: () => void }) {
  const { content, createdAt } = item;
  const { expanded, setExpanded, canExpand } = useStudioViewer();
  const Icon = STUDY_ICONS[content.kind];
  const title = itemTitle(content);
  const detail = itemDetail(content);
  const copyText = copyTextFor(content);
  const expandLabel = expanded ? 'Contraer el visor' : 'Expandir el visor';

  /** Esc contrae el visor expandido; no actúa con el foco en un campo de texto. */
  useStudyKeys(event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setExpanded(false);
  }, expanded);

  return (
    <div className="h-full flex flex-col min-h-0" data-testid="study-viewer">
      <div className="flex items-center gap-2 px-2.5 pt-3 pb-2.5 border-b border-line flex-shrink-0">
        <button
          onClick={onBack}
          aria-label="Volver a Estudio"
          title="Volver a Estudio"
          className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-raised flex-shrink-0"
        >
          <ArrowLeft size={16} />
        </button>
        <Icon size={17} className="text-accent-soft flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block truncate text-[13.5px] text-ink font-medium" title={title}>
            {title}
          </span>
          <small className="block text-[11.5px] text-ink-muted font-mono truncate">
            {detail ? `${detail} · ` : ''}
            {timeAgo(createdAt)}
          </small>
        </span>
        {copyText && <CopyButton text={copyText} />}
        {content.kind === 'presentation' && <PptxDownloadButton data={content.data} className={HEADER_BUTTON} />}
        {canExpand && (
          <button onClick={() => setExpanded(!expanded)} aria-label={expandLabel} title={expandLabel} className={HEADER_BUTTON}>
            {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5">
        <div className={`mx-auto ${READING_KINDS.includes(content.kind) ? 'max-w-[72ch]' : 'max-w-[1100px]'}`}>
          <ViewerContent content={content} expanded={expanded} />
        </div>
      </div>

      <NotesBox collapsible />
    </div>
  );
}

function ViewerContent({ content, expanded }: { content: StudyContent; expanded: boolean }) {
  switch (content.kind) {
    case 'summary':
      return (
        <div className="space-y-4">
          <h3 className="font-display text-xl font-bold text-ink">{content.data.title}</h3>
          <p className="rounded-xl bg-surface-raised border-l-[3px] border-accent px-4 py-3 text-[14.5px] leading-relaxed text-ink-soft">
            {content.data.overview}
          </p>
          <ol className="space-y-2">
            {content.data.keyPoints.map((point, i) => (
              <li key={point} className="flex gap-3 rounded-xl bg-surface-raised px-3.5 py-2.5">
                <span className="font-mono text-[12px] font-bold text-accent flex-shrink-0 pt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <span className="text-[14px] leading-relaxed text-ink-soft">{point}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    case 'report':
      return <Markdown text={content.data} reading />;
    case 'quiz':
      return <Quiz questions={content.data.questions} expanded={expanded} />;
    case 'flashcards':
      return <Flashcards cards={content.data.cards} expanded={expanded} />;
    case 'mindmap':
      return <MindMapTree data={content.data} expanded={expanded} />;
    case 'table':
      return <DataTable data={content.data} expanded={expanded} />;
    case 'infographic':
      return <Infographic data={content.data} expanded={expanded} />;
    case 'presentation':
      return <Presentation data={content.data} expanded={expanded} />;
  }
}
