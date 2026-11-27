/**
 * @file StudyVisuals.tsx
 * @description Cómo se ven los resultados nuevos de Estudio (ORION #18): mapa mental, tabla de datos,
 * infografía armada por la app con íconos y presentación (se descarga como .pptx).
 * Se dibujan dentro del visor de Estudio: el título y las acciones ("Copiar", "Descargar .pptx")
 * van en el encabezado del visor, no aquí. `expanded` = el visor ocupa todo el ancho.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FlaskConical,
  Globe,
  Lightbulb,
  Target,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { InfographicContent, InfographicIcon, MindMapContent, PresentationContent, TableContent } from '../ai/study-items';
import { getElectronAPI } from '../lib/electron';

export function MindMap({ data, expanded = false }: { data: MindMapContent; expanded?: boolean }) {
  return (
    <div className="space-y-3" data-testid="mindmap">
      <div className="mx-auto w-fit max-w-full px-4 py-2 rounded-xl bg-accent text-on-accent text-sm font-semibold text-center">
        {data.central}
      </div>
      <div className={`grid gap-2 sm:grid-cols-2 ${expanded ? 'lg:grid-cols-3' : ''}`}>
        {data.branches.map(branch => (
          <div key={branch.label} className="rounded-xl border border-accent/40 bg-canvas p-2">
            <p className="text-ink text-xs font-semibold mb-1">{branch.label}</p>
            <div className="flex flex-wrap gap-1">
              {branch.children.map(child => (
                <span key={child} className="px-2 py-0.5 rounded-full bg-surface-raised text-[11px] text-ink-soft">
                  {child}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Texto separado por tabulaciones: se pega bien en una hoja de cálculo. */
export function tableToTsv(data: TableContent): string {
  return [data.columns, ...data.rows].map(row => row.map(cell => cell.replace(/[\t\n]+/g, ' ')).join('\t')).join('\n');
}

export function DataTable({ data, expanded = false }: { data: TableContent; expanded?: boolean }) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded-xl border border-line" data-testid="data-table">
      <table className="w-full text-[13px] select-text">
        <thead className="sticky top-0 z-10 bg-surface-raised">
          <tr className="text-left text-ink-subtle">
            {data.columns.map(c => (
              <th key={c} className="px-3 py-2 font-medium border-b border-line whitespace-nowrap">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i} className={i % 2 === 1 ? 'bg-surface-raised/50' : ''}>
              {row.map((cell, j) => (
                <td key={j} className={`px-3 py-2 align-top text-ink-soft ${expanded ? 'whitespace-normal' : 'break-words'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ICONS: Record<InfographicIcon, LucideIcon> = {
  book: BookOpen,
  clock: Clock,
  chart: BarChart3,
  idea: Lightbulb,
  target: Target,
  people: Users,
  globe: Globe,
  check: CheckCircle2,
  warning: AlertTriangle,
  calendar: Calendar,
  money: Wallet,
  science: FlaskConical,
};

export function Infographic({ data, expanded = false }: { data: InfographicContent; expanded?: boolean }) {
  return (
    <div className="rounded-xl bg-canvas border border-line p-3 space-y-3" data-testid="infographic">
      <div className="text-center">
        <p className="text-ink font-bold">{data.title}</p>
        {data.subtitle && <p className="text-ink-muted text-[11px]">{data.subtitle}</p>}
      </div>
      {data.stats.length > 0 && (
        <div className={`grid gap-2 ${expanded ? 'grid-cols-4' : 'grid-cols-2'}`}>
          {data.stats.map(stat => {
            const Icon = ICONS[stat.icon];
            return (
              <div key={stat.label} className="rounded-lg bg-surface-raised p-2 text-center">
                <Icon size={18} className="mx-auto text-accent mb-1" />
                <p className="text-ink text-lg font-bold leading-tight">{stat.value}</p>
                <p className="text-ink-muted text-[10px]">{stat.label}</p>
              </div>
            );
          })}
        </div>
      )}
      <ul className="space-y-1.5">
        {data.points.map(point => {
          const Icon = ICONS[point.icon];
          return (
            <li key={point.text} className="flex gap-2 text-xs text-ink-soft">
              <Icon size={14} className="text-warning flex-shrink-0 mt-0.5" /> {point.text}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Colores de fondo de las diapositivas (los mismos tonos oscuros de la app). */
const SLIDE_BACKGROUNDS = ['#1e293b', '#1e3a8a', '#0f172a'];

/** Las dos últimas carpetas de la ruta ("Documentos\YALEH"), para no mostrar la ruta larga. */
export function savedFolderLabel(filePath: string): string {
  const parts = filePath.split(/[\\/]/).slice(0, -1);
  return parts.slice(-2).join('\\') || filePath;
}

/**
 * Descarga la presentación como .pptx (lo guarda el proceso principal en la carpeta de
 * exportaciones). Vive en el encabezado del visor: el texto va en una sola línea y la ruta
 * completa queda en la ayuda emergente.
 */
export function PptxDownloadButton({ data, className }: { data: PresentationContent; className?: string }) {
  const api = getElectronAPI();
  const [status, setStatus] = useState<{ ok: boolean; text: string; title: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (!api) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await api.exportOffice({
        kind: 'pptx',
        title: data.title,
        slides: [
          { title: data.title, content: '', background: SLIDE_BACKGROUNDS[1] },
          ...data.slides.map((s, i) => ({
            title: s.title,
            content: s.bullets.map(b => `• ${b}`).join('\n'),
            background: SLIDE_BACKGROUNDS[i % 2 === 0 ? 0 : 2],
          })),
        ],
      });
      setStatus(
        result.ok
          ? { ok: true, text: `Guardada en ${savedFolderLabel(result.path)}`, title: result.path }
          : { ok: false, text: result.message, title: result.message }
      );
    } catch {
      setStatus({ ok: false, text: 'No se pudo guardar la presentación.', title: '' });
    } finally {
      setBusy(false);
    }
  };

  if (!api) return null;
  return (
    <>
      <button onClick={() => void download()} disabled={busy} className={className} title="Guardar la presentación como .pptx">
        <Download size={12} /> <span className="whitespace-nowrap">{busy ? 'Guardando…' : 'Descargar .pptx'}</span>
      </button>
      {status && (
        <span
          role={status.ok ? 'status' : 'alert'}
          title={status.title}
          className={`text-[11px] truncate max-w-[18ch] flex-shrink-0 ${status.ok ? 'text-success' : 'text-danger'}`}
        >
          {status.text}
        </span>
      )}
    </>
  );
}

export function Presentation({ data, expanded = false }: { data: PresentationContent; expanded?: boolean }) {
  return (
    <ol className={`grid gap-2 ${expanded ? 'md:grid-cols-2' : ''}`} data-testid="presentation">
      {data.slides.map((slide, i) => (
        <li key={i} className="rounded-lg border border-line bg-canvas p-2.5">
          <p className="text-ink text-[13px] font-semibold">
            {i + 1}. {slide.title}
          </p>
          <ul className="list-disc pl-5 text-[12px] text-ink-soft">
            {slide.bullets.map(b => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
