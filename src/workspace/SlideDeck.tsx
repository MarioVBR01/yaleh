/**
 * @file SlideDeck.tsx
 * @description Presentación en el visor de Estudio. En el kiosko no se puede abrir PowerPoint, así
 * que esta vista previa es lo único que el estudiante ve de las diapositivas durante la sesión:
 * dibuja cada una en 16:9 con el mismo diseño y las mismas medidas que el .pptx
 * (electron/office/export.ts), con los colores fijos de la marca (no los del tema claro/oscuro).
 * El botón "Descargar .pptx" vive en el encabezado del visor.
 */

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Download, StickyNote } from 'lucide-react';
import {
  deckSlides,
  fitFontSize,
  isDarkSlide,
  SLIDE_BRAND,
  type DeckSlide,
  type PresentationContent,
  type PresentationSlide,
} from '@shared/presentation';
import { getElectronAPI } from '../lib/electron';
import { buildDeckIcons } from './slide-icons';
import { ICON_COMPONENTS } from './study-icons';
import { useStudyKeys } from './studio-viewer';

// ─── Medidas ─────────────────────────────────────────────────────────────────
// Las mismas pulgadas que el .pptx (LAYOUT_WIDE: 13,333 × 7,5), en porcentaje del recuadro.

const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const x = (inches: number) => `${(inches / SLIDE_W) * 100}%`;
const y = (inches: number) => `${(inches / SLIDE_H) * 100}%`;
/** Puntos a unidades de contenedor: 1 pt = 1/72 in sobre los 13,333 in de ancho. */
const pt = (points: number) => `${((points / 72 / SLIDE_W) * 100).toFixed(3)}cqw`;

const SOFT = '#D8D2C9';
const FONT = '"Segoe UI", system-ui, sans-serif';

interface BoxProps {
  at: [number, number, number, number];
  /** Sin contenido es un rectángulo de color (franjas, tarjetas, líneas). */
  children?: ReactNode;
  style?: CSSProperties;
}

/** Un cuadro de texto en la posición y el tamaño que tiene en el .pptx: [x, y, ancho, alto]. */
function Box({ at: [bx, by, bw, bh], children, style }: BoxProps) {
  return (
    <div style={{ position: 'absolute', left: x(bx), top: y(by), width: x(bw), height: y(bh), ...style }}>{children}</div>
  );
}

/** Ícono dentro del círculo naranja suave, igual que en el .pptx. */
function IconCircle({ name, at }: { name: PresentationSlide['icon']; at: [number, number, number] }) {
  const Icon = ICON_COMPONENTS[name];
  const [cx, cy, size] = at;
  return (
    <div
      style={{
        position: 'absolute',
        left: x(cx),
        top: y(cy),
        width: x(size),
        height: y(size),
        borderRadius: '50%',
        background: 'rgba(247, 148, 29, 0.15)',
        border: `${pt(1.25)} solid ${SLIDE_BRAND.accent}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={SLIDE_BRAND.accent} style={{ width: '46%', height: '46%' }} strokeWidth={2} />
    </div>
  );
}

/** Viñetas con cuadraditos naranjas. */
function Bullets({ bullets, at, base }: { bullets: string[]; at: [number, number, number, number]; base: number }) {
  const [bx, by, bw, bh] = at;
  const step = Math.min(1.15, bh / Math.max(1, bullets.length));
  return (
    <>
      {bullets.map((bullet, i) => (
        <Box key={`${i}-${bullet}`} at={[bx, by + i * step, bw, step]}>
          <div style={{ display: 'flex', gap: x(0.23), height: '100%' }}>
            <span
              style={{ width: x(0.15), height: y(0.15), background: SLIDE_BRAND.accent, flexShrink: 0, marginTop: y(0.2) }}
            />
            <span style={{ fontSize: pt(fitFontSize(bullet, base, 16, 62)), lineHeight: 1.3 }}>{bullet}</span>
          </div>
        </Box>
      ))}
    </>
  );
}

function SlideBody({ slide }: { slide: PresentationSlide }) {
  const top = 1.95;
  const height = 4.7;

  if (slide.layout === 'two-columns' && slide.columns) {
    return (
      <>
        {slide.columns.slice(0, 2).map((column, i) => {
          const cx = 0.78 + i * 5.95;
          return (
            <div key={column.heading}>
              <Box
                at={[cx, top, 5.55, height]}
                style={{ background: SLIDE_BRAND.white, border: `${pt(1)} solid #E6E0D6`, borderRadius: x(0.12) }}
              />
              <Box at={[cx + 0.3, top + 0.22, 4.95, 0.6]} style={{ display: 'flex', alignItems: 'center' }}>
                <span
                  style={{
                    fontSize: pt(fitFontSize(column.heading, 20, 14, 28)),
                    fontWeight: 700,
                    color: SLIDE_BRAND.accent,
                  }}
                >
                  {column.heading}
                </span>
              </Box>
              <Bullets bullets={column.bullets.slice(0, 5)} at={[cx + 0.3, top + 0.95, 4.95, height - 1.3]} base={20} />
            </div>
          );
        })}
      </>
    );
  }

  if (slide.layout === 'big-number' && slide.stat) {
    return (
      <>
        <Box at={[0.75, top + 0.3, 5.2, 2.2]} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span
            style={{
              fontSize: pt(fitFontSize(slide.stat.value, 96, 40, 5)),
              fontWeight: 900,
              color: SLIDE_BRAND.accent,
              lineHeight: 1,
            }}
          >
            {slide.stat.value}
          </span>
        </Box>
        <Box at={[0.75, top + 2.6, 5.2, 0.9]} style={{ textAlign: 'center' }}>
          <span style={{ fontSize: pt(fitFontSize(slide.stat.label, 18, 12, 60)), color: SLIDE_BRAND.gray }}>
            {slide.stat.label}
          </span>
        </Box>
        <Bullets bullets={slide.bullets.slice(0, 4)} at={[6.5, top + 0.2, 5.9, height - 0.4]} base={24} />
      </>
    );
  }

  if (slide.layout === 'steps' && slide.steps) {
    const steps = slide.steps.slice(0, 5);
    const size = 0.95;
    const usable = 11.6;
    const gap = usable / steps.length;
    const centerY = top + 0.9;
    return (
      <>
        <Box
          at={[0.9 + gap / 2, centerY + size / 2 - 0.02, usable - gap, 0.04]}
          style={{ background: 'rgba(247, 148, 29, 0.4)' }}
        />
        {steps.map((step, i) => {
          const center = 0.9 + gap * (i + 0.5);
          return (
            <div key={`${i}-${step}`}>
              <Box
                at={[center - size / 2, centerY, size, size]}
                style={{
                  background: SLIDE_BRAND.accent,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: pt(22), fontWeight: 900, color: SLIDE_BRAND.white }}>{i + 1}</span>
              </Box>
              <Box at={[center - gap / 2 + 0.12, centerY + size + 0.25, gap - 0.24, 2.2]} style={{ textAlign: 'center' }}>
                <span style={{ fontSize: pt(fitFontSize(step, 16, 11, 48)), lineHeight: 1.3 }}>{step}</span>
              </Box>
            </div>
          );
        })}
      </>
    );
  }

  return <Bullets bullets={slide.bullets.slice(0, 6)} at={[0.95, top, 10.8, height]} base={28} />;
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Una diapositiva en 16:9. `number` es su lugar en la presentación (va en el pie). */
export function SlidePreview({
  item,
  deck,
  number,
  now = new Date(),
}: {
  item: DeckSlide;
  deck: PresentationContent;
  number: number;
  now?: Date;
}) {
  const dark = isDarkSlide(item);
  return (
    <div
      data-testid="slide-preview"
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio: '16 / 9',
        overflow: 'hidden',
        borderRadius: '0.6rem',
        containerType: 'inline-size',
        background: dark ? SLIDE_BRAND.ink : SLIDE_BRAND.warmGray,
        color: dark ? SLIDE_BRAND.white : SLIDE_BRAND.text,
        fontFamily: FONT,
        boxShadow: '0 6px 20px rgba(0,0,0,0.25)',
      }}
    >
      {!dark && (
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: x(0.1), background: SLIDE_BRAND.accent }} />
      )}

      {item.kind === 'cover' && (
        <>
          <Box at={[9.1, -1.9, 0.95, 11.3]} style={{ background: SLIDE_BRAND.accent, transform: 'rotate(20deg)' }} />
          <Box at={[10.4, -1.9, 0.22, 11.3]} style={{ background: 'rgba(247, 148, 29, 0.45)', transform: 'rotate(20deg)' }} />
          <Box at={[0.9, 2.0, 7.7, 2.0]} style={{ display: 'flex', alignItems: 'flex-end' }}>
            <span style={{ fontSize: pt(fitFontSize(deck.title, 44, 26, 44)), fontWeight: 900, lineHeight: 1.1 }}>
              {deck.title}
            </span>
          </Box>
          {deck.subtitle && (
            <Box at={[0.95, 4.15, 7.5, 1.0]}>
              <span style={{ fontSize: pt(fitFontSize(deck.subtitle, 18, 12, 95)), color: SOFT, lineHeight: 1.35 }}>
                {deck.subtitle}
              </span>
            </Box>
          )}
          <IconCircle name={deck.slides[0]?.icon ?? 'idea'} at={[10.7, 2.55, 1.9]} />
          <Box at={[0.95, 6.45, 6, 0.4]}>
            <span style={{ fontSize: pt(11), color: SLIDE_BRAND.gray }}>
              YALEH · {now.getDate()} de {MONTHS[now.getMonth()]} de {now.getFullYear()}
            </span>
          </Box>
        </>
      )}

      {item.kind === 'agenda' && <Agenda titles={item.titles} />}

      {item.kind === 'content' && item.slide.layout === 'quote' && (
        <>
          <Box at={[0.7, 0.6, 2.5, 2.2]}>
            <span style={{ fontSize: pt(150), fontWeight: 900, color: SLIDE_BRAND.accent, lineHeight: 1 }}>“</span>
          </Box>
          <Box at={[1.6, 2.2, 10.1, 3.0]} style={{ display: 'flex', alignItems: 'center' }}>
            <span
              style={{
                fontSize: pt(fitFontSize(item.slide.quote ?? item.slide.title, 32, 18, 160)),
                fontWeight: 600,
                lineHeight: 1.35,
              }}
            >
              {item.slide.quote ?? item.slide.title}
            </span>
          </Box>
          <Box at={[1.65, 5.4, 10, 0.5]}>
            <span style={{ fontSize: pt(14), color: SOFT }}>{item.slide.title}</span>
          </Box>
        </>
      )}

      {item.kind === 'content' && item.slide.layout !== 'quote' && (
        <>
          <Box at={[0.5, 0.45, 1.15, 0.9]} style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: pt(40), fontWeight: 900, color: SLIDE_BRAND.accent }}>
              {String(item.number).padStart(2, '0')}
            </span>
          </Box>
          <Box at={[1.7, 0.5, 9.9, 0.85]} style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: pt(fitFontSize(item.slide.title, 30, 18, 48)), fontWeight: 700, lineHeight: 1.2 }}>
              {item.slide.title}
            </span>
          </Box>
          <IconCircle name={item.slide.icon} at={[11.9, 0.5, 0.95]} />
          <SlideBody slide={item.slide} />
        </>
      )}

      {item.kind === 'takeaways' && <Takeaways takeaways={item.takeaways} />}

      {item.kind !== 'cover' && (
        <>
          <Box at={[0.5, 6.92, 9.5, 0.35]} style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: pt(10), color: SLIDE_BRAND.gray }}>{deck.title}</span>
          </Box>
          <Box at={[12.1, 6.92, 0.7, 0.35]} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            <span style={{ fontSize: pt(10), color: SLIDE_BRAND.gray }}>{number}</span>
          </Box>
        </>
      )}
    </div>
  );
}

function Agenda({ titles }: { titles: string[] }) {
  const twoColumns = titles.length > 5;
  const half = Math.ceil(titles.length / 2);
  const groups = twoColumns ? [titles.slice(0, half), titles.slice(half)] : [titles];
  return (
    <>
      <Box at={[0.75, 0.55, 8, 0.85]} style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: pt(30), fontWeight: 900 }}>Contenido</span>
      </Box>
      <Box at={[0.78, 1.45, 1.1, 0.05]} style={{ background: SLIDE_BRAND.accent }} />
      {groups.map((group, column) =>
        group.map((title, i) => {
          const position = (twoColumns ? column * half : 0) + i + 1;
          const left = 0.8 + column * 6.1;
          const top = 1.95 + i * 0.78;
          return (
            <div key={`${column}-${i}-${title}`}>
              <Box at={[left, top, 0.65, 0.55]} style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ fontSize: pt(16), fontWeight: 900, color: SLIDE_BRAND.accent }}>
                  {String(position).padStart(2, '0')}
                </span>
              </Box>
              <Box at={[left + 0.68, top, twoColumns ? 4.9 : 10.4, 0.55]} style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ fontSize: pt(fitFontSize(title, 16, 11, twoColumns ? 42 : 80)) }}>{title}</span>
              </Box>
            </div>
          );
        })
      )}
    </>
  );
}

function Takeaways({ takeaways }: { takeaways: string[] }) {
  const list = takeaways.slice(0, 3);
  const gap = 0.35;
  const width = (11.6 - gap * (list.length - 1)) / Math.max(1, list.length);
  return (
    <>
      <Box at={[0.85, 0.7, 8, 0.9]} style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: pt(32), fontWeight: 900 }}>Para recordar</span>
      </Box>
      <Box at={[0.88, 1.65, 1.1, 0.05]} style={{ background: SLIDE_BRAND.accent }} />
      {list.map((idea, i) => {
        const left = 0.85 + i * (width + gap);
        return (
          <div key={`${i}-${idea}`}>
            <Box
              at={[left, 2.4, width, 3.4]}
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: `${pt(1)} solid ${SLIDE_BRAND.accent}`,
                borderRadius: x(0.12),
              }}
            />
            <Box at={[left + 0.3, 2.7, 1.2, 0.7]} style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ fontSize: pt(26), fontWeight: 900, color: SLIDE_BRAND.accent }}>
                {String(i + 1).padStart(2, '0')}
              </span>
            </Box>
            <Box at={[left + 0.3, 3.5, width - 0.6, 2.1]}>
              <span style={{ fontSize: pt(fitFontSize(idea, 18, 12, 90)), lineHeight: 1.35 }}>{idea}</span>
            </Box>
          </div>
        );
      })}
    </>
  );
}

// ─── Visor de la presentación ────────────────────────────────────────────────

const NAV_BUTTON = 'w-7 h-7 flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-raised';

export function Presentation({ data, expanded = false }: { data: PresentationContent; expanded?: boolean }) {
  const slides = useMemo(() => deckSlides(data), [data]);
  const [index, setIndex] = useState(0);
  const [notesOpen, setNotesOpen] = useState(true);
  const position = Math.min(index, slides.length - 1);
  const current = slides[position];
  const go = (delta: number) => setIndex(i => (i + delta + slides.length) % slides.length);

  useStudyKeys(event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(event.key === 'ArrowLeft' ? -1 : 1);
  });

  const notes = current.kind === 'content' ? current.slide.notes : '';

  return (
    <div className="space-y-3" data-testid="presentation">
      <SlidePreview item={current} deck={data} number={position + 1} />

      <div className="flex items-center justify-center gap-3">
        <button onClick={() => go(-1)} aria-label="Diapositiva anterior" className={NAV_BUTTON}>
          <ChevronLeft size={16} />
        </button>
        <span className="font-mono text-[12px] text-ink-muted" data-testid="slide-counter">
          {position + 1} / {slides.length}
        </span>
        <button onClick={() => go(1)} aria-label="Diapositiva siguiente" className={NAV_BUTTON}>
          <ChevronRight size={16} />
        </button>
      </div>

      {expanded && (
        <div className="flex gap-2 overflow-x-auto pb-1" data-testid="slide-strip">
          {slides.map((item, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Ir a la diapositiva ${i + 1}`}
              aria-current={i === position}
              className={`w-[108px] flex-shrink-0 rounded-lg ${i === position ? 'ring-2 ring-accent' : 'opacity-70 hover:opacity-100'}`}
            >
              <SlidePreview item={item} deck={data} number={i + 1} />
            </button>
          ))}
        </div>
      )}

      {expanded && notes && (
        <div className="rounded-xl border border-line bg-surface-raised">
          <button
            onClick={() => setNotesOpen(o => !o)}
            aria-expanded={notesOpen}
            className="w-full flex items-center gap-2 px-3 py-2 text-[12.5px] text-ink"
          >
            <StickyNote size={14} className="text-accent-soft" />
            <span className="flex-1 text-left font-medium">Notas del orador</span>
            <span className="text-ink-subtle">{notesOpen ? '−' : '+'}</span>
          </button>
          {notesOpen && <p className="px-3 pb-3 text-[13px] leading-relaxed text-ink-soft">{notes}</p>}
        </div>
      )}
    </div>
  );
}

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
      const result = await api.exportOffice({ kind: 'pptx', title: data.title, deck: data, icons: await buildDeckIcons(data) });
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
