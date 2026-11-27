/**
 * @file StudyVisuals.tsx
 * @description Cómo se ven los resultados nuevos de Estudio (ORION #18): mapa mental, tabla de
 * datos e infografía tipo póster, armada por la app con los íconos y la marca de YALEH (el
 * encabezado oscuro no cambia con el tema). La presentación vive en SlideDeck.tsx.
 * Se dibujan dentro del visor de Estudio: el título y las acciones ("Copiar", "Descargar .pptx")
 * van en el encabezado del visor, no aquí. `expanded` = el visor ocupa todo el ancho.
 */

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { SLIDE_BRAND } from '@shared/presentation';
import type { InfographicContent, MindMapContent, TableContent } from '../ai/study-items';
import { ICON_COMPONENTS as ICONS } from './study-icons';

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


/** Aparición escalonada de los bloques del póster (con "reducir animaciones" solo se desvanece). */
function Block({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07, duration: 0.3 }} className={className}>
      {children}
    </motion.div>
  );
}

export function Infographic({ data, expanded = false }: { data: InfographicContent; expanded?: boolean }) {
  let block = 0;
  return (
    <div className="rounded-2xl overflow-hidden border border-line bg-canvas" data-testid="infographic">
      {/* Encabezado oscuro de marca, con la franja diagonal naranja del login. */}
      <div className="relative overflow-hidden px-5 py-5" style={{ background: SLIDE_BRAND.ink }}>
        <div
          className="absolute -top-10 -bottom-10 w-7"
          style={{ left: '78%', background: SLIDE_BRAND.accent, transform: 'rotate(20deg)' }}
          aria-hidden
        />
        <div
          className="absolute -top-10 -bottom-10 w-1.5"
          style={{ left: '86%', background: 'rgba(247, 148, 29, 0.45)', transform: 'rotate(20deg)' }}
          aria-hidden
        />
        <p className="relative text-[10px] tracking-[0.18em] uppercase" style={{ color: SLIDE_BRAND.accent }}>
          Infografía
        </p>
        <h3 className={`relative font-display font-bold mt-1 leading-tight ${expanded ? 'text-3xl' : 'text-xl'}`} style={{ color: SLIDE_BRAND.white }}>
          {data.title}
        </h3>
        {data.subtitle && (
          <p className={`relative mt-1.5 ${expanded ? 'text-sm' : 'text-[12.5px]'}`} style={{ color: '#D8D2C9' }}>
            {data.subtitle}
          </p>
        )}
      </div>

      <div className="p-4 space-y-4">
        {data.stats.length > 0 && (
          <Block index={block++} className={`grid gap-2.5 ${expanded ? 'grid-cols-4' : 'grid-cols-2'}`}>
            {data.stats.map(stat => {
              const Icon = ICONS[stat.icon];
              return (
                <div key={`${stat.label}-${stat.value}`} className="rounded-xl bg-surface-raised p-3 text-center">
                  <span className="w-8 h-8 mx-auto mb-1.5 flex items-center justify-center rounded-full bg-accent/15">
                    <Icon size={16} className="text-accent" />
                  </span>
                  <p className={`text-ink font-bold leading-tight ${expanded ? 'text-2xl' : 'text-lg'}`}>{stat.value}</p>
                  <p className="text-ink-muted text-[11px] mt-0.5">{stat.label}</p>
                </div>
              );
            })}
          </Block>
        )}

        <Block index={block++} className={`grid gap-2.5 ${expanded ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {data.points.map((point, i) => {
            const Icon = ICONS[point.icon];
            return (
              <div key={point.text} className="flex gap-3 rounded-xl border border-line p-3">
                <span className="font-mono text-[12px] font-bold text-accent flex-shrink-0 pt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <Icon size={15} className="text-accent-soft flex-shrink-0 mt-0.5" />
                <span className={`text-ink-soft leading-snug ${expanded ? 'text-[14px]' : 'text-[13px]'}`}>{point.text}</span>
              </div>
            );
          })}
        </Block>

        {data.steps && (
          <Block index={block++}>
            <p className="text-[10px] tracking-[0.14em] uppercase text-ink-muted mb-2">Cómo se hace</p>
            <ol className={expanded ? 'flex gap-2' : 'space-y-2.5'}>
              {data.steps.map((step, i) => (
                <li key={step} className={expanded ? 'flex-1 text-center' : 'flex gap-3 items-start'}>
                  <span
                    className={`w-7 h-7 flex items-center justify-center rounded-full bg-accent text-on-accent text-[12px] font-bold flex-shrink-0 ${
                      expanded ? 'mx-auto mb-1.5' : ''
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span className="text-[12.5px] text-ink-soft leading-snug">{step}</span>
                </li>
              ))}
            </ol>
          </Block>
        )}

        {data.takeaway && (
          <Block index={block++}>
            <div className="rounded-xl bg-accent/15 border border-accent/40 px-4 py-3">
              <p className="text-[10px] tracking-[0.14em] uppercase text-accent font-semibold">Para recordar</p>
              <p className={`text-ink mt-1 leading-snug ${expanded ? 'text-[15px]' : 'text-[13.5px]'}`}>{data.takeaway}</p>
            </div>
          </Block>
        )}

        <p className="text-[11px] text-ink-subtle text-center pt-1">Hecho con YALEH a partir de tus fuentes</p>
      </div>
    </div>
  );
}
