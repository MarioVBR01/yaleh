/**
 * @file export.ts
 * @description Exportaciones que guarda el proceso principal, directo en la carpeta de
 * exportaciones (Documentos\YALEH por defecto), sin diálogo del sistema. Funciona sin conexión.
 * - Presentación → .pptx (PptxGenJS) con el tema de YALEH: negro, naranja y gris cálido, los
 *   mismos diseños que la vista previa del visor (shared/presentation.ts) y notas del orador.
 *   En el kiosko no se puede abrir PowerPoint: el archivo es para después de la sesión.
 * - exportFileName y saveUnique también los usa el PDF del historial (ORION #8).
 */

import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';
import type { OfficeExportRequest } from '../../shared/ipc-types';
import {
  deckSlides,
  fitFontSize as fitSize,
  SLIDE_BRAND,
  type InfographicIcon,
  type PresentationContent,
  type PresentationSlide,
} from '../../shared/presentation';

// ─── Tema ────────────────────────────────────────────────────────────────────

/** Alto en pulgadas de LAYOUT_WIDE (16:9 → 13,333 × 7,5). */
const H = 7.5;

/** PptxGenJS quiere los colores sin "#". */
const hex = (value: string) => value.replace('#', '');
const INK = hex(SLIDE_BRAND.ink);
const ACCENT = hex(SLIDE_BRAND.accent);
const WHITE = hex(SLIDE_BRAND.white);
const WARM = hex(SLIDE_BRAND.warmGray);
const TEXT = hex(SLIDE_BRAND.text);
const GRAY = hex(SLIDE_BRAND.gray);
/** Texto secundario sobre el fondo negro. */
const SOFT = 'D8D2C9';

/** Segoe UI y sus variantes vienen en todo Windows: no hay que incrustar tipografías. */
const FONT = 'Segoe UI';
const FONT_TITLE = 'Segoe UI Semibold';
const FONT_BLACK = 'Segoe UI Black';

const MASTER_DARK = 'YALEH_OSCURA';
const MASTER_LIGHT = 'YALEH_CLARA';

type Icons = Partial<Record<InfographicIcon, string>>;
type Slide = ReturnType<PptxGenJS['addSlide']>;

function defineTheme(pptx: PptxGenJS): void {
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'YALEH';
  pptx.company = 'YALEH';
  pptx.theme = { headFontFace: FONT_TITLE, bodyFontFace: FONT };
  pptx.defineSlideMaster({ title: MASTER_DARK, background: { color: INK } });
  pptx.defineSlideMaster({
    title: MASTER_LIGHT,
    background: { color: WARM },
    // Barra naranja fina a la izquierda, en todas las de contenido.
    objects: [{ rect: { x: 0, y: 0, w: 0.1, h: H, fill: { color: ACCENT } } }],
  });
}

/**
 * Ícono dentro de un círculo naranja. Los PNG llegan en naranja (los dibuja la interfaz), así que
 * el círculo va translúcido: sobre el gris cálido queda naranja suave y sobre el negro, un aro.
 */
function addIcon(pptx: PptxGenJS, slide: Slide, icons: Icons, name: InfographicIcon, x: number, y: number, size: number): void {
  slide.addShape(pptx.ShapeType.ellipse, {
    x,
    y,
    w: size,
    h: size,
    fill: { color: ACCENT, transparency: 85 },
    line: { color: ACCENT, width: 1.25 },
  });
  const data = icons[name];
  if (!data) return;
  const pad = size * 0.27;
  slide.addImage({ data, x: x + pad, y: y + pad, w: size - pad * 2, h: size - pad * 2 });
}

/** Pie: el título de la presentación a la izquierda y el número a la derecha. En la portada no va. */
function addFooter(slide: Slide, deckTitle: string, number: number): void {
  slide.addText(deckTitle, { x: 0.5, y: 6.92, w: 9.5, h: 0.35, fontSize: 10, color: GRAY, fontFace: FONT, valign: 'middle' });
  slide.addText(String(number), {
    x: 12.1,
    y: 6.92,
    w: 0.7,
    h: 0.35,
    fontSize: 10,
    color: GRAY,
    fontFace: FONT,
    align: 'right',
    valign: 'middle',
  });
}

function formatDate(date: Date): string {
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
}

// ─── Diapositivas ────────────────────────────────────────────────────────────

/** Portada: fondo negro, franja diagonal naranja (como el login) y el ícono en grande. */
function addCover(pptx: PptxGenJS, deck: PresentationContent, icons: Icons, now: Date): void {
  const slide = pptx.addSlide({ masterName: MASTER_DARK });
  slide.addShape(pptx.ShapeType.rect, { x: 9.1, y: -1.9, w: 0.95, h: 11.3, fill: { color: ACCENT }, rotate: 20 });
  slide.addShape(pptx.ShapeType.rect, { x: 10.4, y: -1.9, w: 0.22, h: 11.3, fill: { color: ACCENT, transparency: 55 }, rotate: 20 });
  slide.addText(deck.title, {
    x: 0.9,
    y: 2.0,
    w: 7.7,
    h: 2.0,
    fontSize: fitSize(deck.title, 44, 26, 44),
    bold: true,
    color: WHITE,
    fontFace: FONT_BLACK,
    valign: 'bottom',
  });
  if (deck.subtitle) {
    slide.addText(deck.subtitle, {
      x: 0.95,
      y: 4.15,
      w: 7.5,
      h: 1.0,
      fontSize: fitSize(deck.subtitle, 18, 12, 95),
      color: SOFT,
      fontFace: FONT,
      valign: 'top',
    });
  }
  addIcon(pptx, slide, icons, deck.slides[0]?.icon ?? 'idea', 10.7, 2.55, 1.9);
  slide.addText(`YALEH · ${formatDate(now)}`, { x: 0.95, y: 6.45, w: 6, h: 0.4, fontSize: 11, color: GRAY, fontFace: FONT });
  slide.addNotes('Presentación generada por YALEH a partir de las fuentes de la sesión.');
}

/** Contenido: la agenda la arma la app con los títulos del deck, no la IA. */
function addAgenda(pptx: PptxGenJS, deck: PresentationContent, titles: string[], number: number): void {
  const slide = pptx.addSlide({ masterName: MASTER_LIGHT });
  slide.addText('Contenido', { x: 0.75, y: 0.55, w: 8, h: 0.85, fontSize: 30, bold: true, color: TEXT, fontFace: FONT_BLACK, valign: 'middle' });
  slide.addShape(pptx.ShapeType.rect, { x: 0.78, y: 1.45, w: 1.1, h: 0.05, fill: { color: ACCENT } });

  const twoColumns = titles.length > 5;
  const half = Math.ceil(titles.length / 2);
  const groups = twoColumns ? [titles.slice(0, half), titles.slice(half)] : [titles];
  const step = 0.78;
  groups.forEach((group, column) => {
    const x = 0.8 + column * 6.1;
    group.forEach((title, i) => {
      const position = (twoColumns ? column * half : 0) + i + 1;
      const y = 1.95 + i * step;
      slide.addText(String(position).padStart(2, '0'), {
        x,
        y,
        w: 0.65,
        h: 0.55,
        fontSize: 16,
        bold: true,
        color: ACCENT,
        fontFace: FONT_BLACK,
        valign: 'middle',
      });
      slide.addText(title, {
        x: x + 0.68,
        y,
        w: twoColumns ? 4.9 : 10.4,
        h: 0.55,
        fontSize: fitSize(title, 16, 11, twoColumns ? 42 : 80),
        color: TEXT,
        fontFace: FONT,
        valign: 'middle',
      });
    });
  });
  addFooter(slide, deck.title, number);
  slide.addNotes('Repasa de qué trata cada parte antes de entrar en detalle.');
}

/** Viñetas con cuadraditos naranjas (PptxGenJS no colorea la viñeta aparte del texto). */
function addBullets(pptx: PptxGenJS, slide: Slide, bullets: string[], box: { x: number; y: number; w: number; h: number }): void {
  if (bullets.length === 0) return;
  const step = Math.min(1.15, box.h / bullets.length);
  const base = bullets.length <= 3 ? 28 : 24;
  bullets.forEach((bullet, i) => {
    const y = box.y + i * step;
    slide.addShape(pptx.ShapeType.rect, { x: box.x, y: y + 0.2, w: 0.15, h: 0.15, fill: { color: ACCENT } });
    slide.addText(bullet, {
      x: box.x + 0.38,
      y,
      w: box.w - 0.38,
      h: step,
      fontSize: fitSize(bullet, base, 16, 62),
      color: TEXT,
      fontFace: FONT,
      valign: 'top',
    });
  });
}

function addContentSlide(pptx: PptxGenJS, deck: PresentationContent, item: PresentationSlide, position: number, number: number, icons: Icons): void {
  const dark = item.layout === 'quote';
  const slide = pptx.addSlide({ masterName: dark ? MASTER_DARK : MASTER_LIGHT });

  if (dark) {
    // Cita: comillas grandes naranjas y la frase en blanco.
    slide.addText('“', { x: 0.7, y: 0.6, w: 2.5, h: 2.2, fontSize: 150, color: ACCENT, fontFace: FONT_BLACK, valign: 'top' });
    slide.addText(item.quote ?? item.title, {
      x: 1.6,
      y: 2.2,
      w: 10.1,
      h: 3.0,
      fontSize: fitSize(item.quote ?? item.title, 32, 18, 160),
      color: WHITE,
      fontFace: FONT_TITLE,
      valign: 'middle',
    });
    slide.addText(item.title, { x: 1.65, y: 5.4, w: 10, h: 0.5, fontSize: 14, color: SOFT, fontFace: FONT });
  } else {
    slide.addText(String(position).padStart(2, '0'), {
      x: 0.5,
      y: 0.45,
      w: 1.15,
      h: 0.9,
      fontSize: 40,
      bold: true,
      color: ACCENT,
      fontFace: FONT_BLACK,
      valign: 'middle',
    });
    slide.addText(item.title, {
      x: 1.7,
      y: 0.5,
      w: 9.9,
      h: 0.85,
      fontSize: fitSize(item.title, 30, 18, 48),
      bold: true,
      color: TEXT,
      fontFace: FONT_TITLE,
      valign: 'middle',
    });
    addIcon(pptx, slide, icons, item.icon, 11.9, 0.5, 0.95);
    addBody(pptx, slide, item);
  }

  if (item.notes) slide.addNotes(item.notes);
  addFooter(slide, deck.title, number);
}

/** El cuerpo de la diapositiva según su diseño. */
function addBody(pptx: PptxGenJS, slide: Slide, item: PresentationSlide): void {
  const top = 1.95;
  const height = 4.7;

  if (item.layout === 'two-columns' && item.columns) {
    item.columns.slice(0, 2).forEach((column, i) => {
      const x = 0.78 + i * 5.95;
      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y: top,
        w: 5.55,
        h: height,
        fill: { color: WHITE },
        line: { color: 'E6E0D6', width: 1 },
        rectRadius: 0.12,
      });
      slide.addText(column.heading, {
        x: x + 0.3,
        y: top + 0.22,
        w: 4.95,
        h: 0.6,
        fontSize: fitSize(column.heading, 20, 14, 28),
        bold: true,
        color: ACCENT,
        fontFace: FONT_TITLE,
        valign: 'middle',
      });
      addBullets(pptx, slide, column.bullets.slice(0, 5), { x: x + 0.3, y: top + 0.95, w: 4.95, h: height - 1.3 });
    });
    return;
  }

  if (item.layout === 'big-number' && item.stat) {
    slide.addText(item.stat.value, {
      x: 0.75,
      y: top + 0.3,
      w: 5.2,
      h: 2.2,
      fontSize: fitSize(item.stat.value, 96, 40, 5),
      bold: true,
      color: ACCENT,
      fontFace: FONT_BLACK,
      valign: 'middle',
      align: 'center',
    });
    slide.addText(item.stat.label, {
      x: 0.75,
      y: top + 2.6,
      w: 5.2,
      h: 0.9,
      fontSize: fitSize(item.stat.label, 18, 12, 60),
      color: GRAY,
      fontFace: FONT,
      align: 'center',
      valign: 'top',
    });
    addBullets(pptx, slide, item.bullets.slice(0, 4), { x: 6.5, y: top + 0.2, w: 5.9, h: height - 0.4 });
    return;
  }

  if (item.layout === 'steps' && item.steps) {
    const steps = item.steps.slice(0, 5);
    const size = 0.95;
    const usable = 11.6;
    const gap = usable / steps.length;
    const centerY = top + 0.9;
    // La línea que une los pasos va primero: los círculos se dibujan encima.
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.9 + gap / 2,
      y: centerY + size / 2 - 0.02,
      w: usable - gap,
      h: 0.04,
      fill: { color: ACCENT, transparency: 60 },
    });
    steps.forEach((step, i) => {
      const center = 0.9 + gap * (i + 0.5);
      slide.addShape(pptx.ShapeType.ellipse, { x: center - size / 2, y: centerY, w: size, h: size, fill: { color: ACCENT } });
      slide.addText(String(i + 1), {
        x: center - size / 2,
        y: centerY,
        w: size,
        h: size,
        fontSize: 22,
        bold: true,
        color: WHITE,
        fontFace: FONT_BLACK,
        align: 'center',
        valign: 'middle',
      });
      slide.addText(step, {
        x: center - gap / 2 + 0.12,
        y: centerY + size + 0.25,
        w: gap - 0.24,
        h: 2.2,
        fontSize: fitSize(step, 16, 11, 48),
        color: TEXT,
        fontFace: FONT,
        align: 'center',
        valign: 'top',
      });
    });
    return;
  }

  addBullets(pptx, slide, item.bullets.slice(0, 6), { x: 0.95, y: top, w: 10.8, h: height });
}

/** "Para recordar": fondo negro y las ideas en tarjetas con número naranja. */
function addTakeaways(pptx: PptxGenJS, deck: PresentationContent, takeaways: string[], number: number): void {
  const slide = pptx.addSlide({ masterName: MASTER_DARK });
  slide.addText('Para recordar', { x: 0.85, y: 0.7, w: 8, h: 0.9, fontSize: 32, bold: true, color: WHITE, fontFace: FONT_BLACK, valign: 'middle' });
  slide.addShape(pptx.ShapeType.rect, { x: 0.88, y: 1.65, w: 1.1, h: 0.05, fill: { color: ACCENT } });

  const list = takeaways.slice(0, 3);
  const gap = 0.35;
  const width = (11.6 - gap * (list.length - 1)) / list.length;
  list.forEach((idea, i) => {
    const x = 0.85 + i * (width + gap);
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y: 2.4,
      w: width,
      h: 3.4,
      fill: { color: WHITE, transparency: 92 },
      line: { color: ACCENT, width: 1 },
      rectRadius: 0.12,
    });
    slide.addText(String(i + 1).padStart(2, '0'), {
      x: x + 0.3,
      y: 2.7,
      w: 1.2,
      h: 0.7,
      fontSize: 26,
      bold: true,
      color: ACCENT,
      fontFace: FONT_BLACK,
      valign: 'middle',
    });
    slide.addText(idea, {
      x: x + 0.3,
      y: 3.5,
      w: width - 0.6,
      h: 2.1,
      fontSize: fitSize(idea, 18, 12, 90),
      color: WHITE,
      fontFace: FONT,
      valign: 'top',
    });
  });
  addFooter(slide, deck.title, number);
  slide.addNotes('Cierra repitiendo estas ideas: son las que deberían quedar.');
}

// ─── Archivo ─────────────────────────────────────────────────────────────────

/** Arma el .pptx con el tema de YALEH: portada, contenido, el deck y "Para recordar". */
export async function buildPptx(deck: PresentationContent, icons: Icons = {}, now: Date = new Date()): Promise<Buffer> {
  const pptx = new PptxGenJS();
  defineTheme(pptx);
  deckSlides(deck).forEach((item, index) => {
    const number = index + 1;
    switch (item.kind) {
      case 'cover':
        return addCover(pptx, deck, icons, now);
      case 'agenda':
        return addAgenda(pptx, deck, item.titles, number);
      case 'content':
        return addContentSlide(pptx, deck, item.slide, item.number, number, icons);
      case 'takeaways':
        return addTakeaways(pptx, deck, item.takeaways, number);
    }
  });
  const data = await pptx.write({ outputType: 'nodebuffer' });
  return data as Buffer;
}

const EXTENSIONS = { pptx: 'pptx', pdf: 'pdf' } as const;

/** Nombre con fecha y hora: "Presentación 2026-10-03 15-30-12.pptx" (sin caracteres inválidos en Windows). */
export function exportFileName(title: string, kind: keyof typeof EXTENSIONS, date: Date = new Date()): string {
  const clean = title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Archivo';
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(
    date.getMinutes()
  )}-${pad(date.getSeconds())}`;
  return `${clean} ${stamp}.${EXTENSIONS[kind]}`;
}

/** Guarda sin sobrescribir: si el nombre existe, agrega " (2)", " (3)", … */
export function saveUnique(directory: string, fileName: string, data: Buffer): string {
  fs.mkdirSync(directory, { recursive: true });
  const ext = path.extname(fileName);
  const base = fileName.slice(0, -ext.length);
  let target = path.join(directory, fileName);
  for (let i = 2; fs.existsSync(target); i++) target = path.join(directory, `${base} (${i})${ext}`);
  fs.writeFileSync(target, data);
  return target;
}

export async function exportOfficeFile(request: OfficeExportRequest, directory: string, now: Date = new Date()): Promise<string> {
  return saveUnique(directory, exportFileName(request.title, request.kind, now), await buildPptx(request.deck, request.icons, now));
}
