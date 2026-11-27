/**
 * @file validate.ts
 * @description Validación de los mensajes IPC: origen del remitente y argumentos.
 */

import type { LocalAiRequest, LocalAiTask, LocalAiTurn, OfficeExportRequest } from '../../shared/ipc-types';
import {
  INFOGRAPHIC_ICONS,
  SLIDE_LAYOUTS,
  type InfographicIcon,
  type PresentationContent,
  type PresentationSlide,
  type SlideLayout,
} from '../../shared/presentation';

export interface SenderTrust {
  /** URL `file://` del index.html de la interfaz empaquetada. */
  appIndexUrl: string;
  /** Origen del servidor de Vite; null cuando la app está empaquetada. */
  devServerOrigin: string | null;
  /** Orígenes web de YALEH aceptados (se habilitan en la fase 4). */
  trustedWebOrigins: readonly string[];
}

function normalizeFileUrl(url: URL): string {
  // Windows no distingue mayúsculas en las rutas; Chromium puede cambiar la letra de unidad.
  return decodeURIComponent(url.pathname).toLowerCase();
}

/** Devuelve true si el mensaje viene de la interfaz propia de YALEH. */
export function isTrustedSenderUrl(rawUrl: string | undefined, trust: SenderTrust): boolean {
  if (!rawUrl) return false;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }

  if (url.protocol === 'file:') {
    const expected = new URL(trust.appIndexUrl);
    return expected.protocol === 'file:' && normalizeFileUrl(url) === normalizeFileUrl(expected);
  }
  if (trust.devServerOrigin && url.origin === trust.devServerOrigin) return true;
  return trust.trustedWebOrigins.includes(url.origin);
}

/** Valida la duración pedida por la interfaz. Lanza un error si no es válida. */
export function parseDurationSeconds(value: unknown, minSeconds: number, maxSeconds: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new Error('La duración debe ser un número entero de segundos.');
  }
  if (value < minSeconds || value > maxSeconds) {
    throw new Error('La duración está fuera del rango permitido.');
  }
  return value;
}

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/** Identificadores de sesión, fuente o nota. */
export function parseId(value: unknown, what = 'identificador'): string {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) throw new Error(`${what} no válido.`);
  return value;
}

/** Máximo de texto por fuente (unos 20 millones de caracteres). */
export const MAX_SOURCE_CHARS = 20_000_000;

export function parseSourceInput(source: unknown, text: unknown) {
  const s = source as { id?: unknown; name?: unknown; type?: unknown; size?: unknown } | null;
  if (!s || typeof s !== 'object') throw new Error('Fuente no válida.');
  if (typeof s.name !== 'string' || s.name.length === 0 || s.name.length > 300) throw new Error('Nombre de archivo no válido.');
  if (typeof s.type !== 'string' || s.type.length > 200) throw new Error('Tipo de archivo no válido.');
  if (typeof s.size !== 'number' || !Number.isFinite(s.size) || s.size < 0) throw new Error('Tamaño no válido.');
  if (typeof text !== 'string' || text.length > MAX_SOURCE_CHARS) throw new Error('Texto no válido.');
  return { source: { id: parseId(s.id, 'Fuente'), name: s.name, type: s.type, size: s.size }, text };
}

export function parseNoteInput(note: unknown) {
  const n = note as { id?: unknown; text?: unknown } | null;
  if (!n || typeof n !== 'object') throw new Error('Nota no válida.');
  if (typeof n.text !== 'string' || n.text.length > 100_000) throw new Error('Texto de la nota no válido.');
  return { id: parseId(n.id, 'Nota'), text: n.text };
}

const LOCAL_AI_TASKS: readonly LocalAiTask[] = ['chat', 'summary', 'flashcards', 'quiz', 'report', 'mindmap', 'table', 'infographic'];

/** Pedido al asistente sin conexión. */
export function parseLocalAiRequest(value: unknown): LocalAiRequest {
  const r = value as Partial<Record<keyof LocalAiRequest, unknown>> | null;
  if (!r || typeof r !== 'object') throw new Error('Pedido no válido.');
  if (!LOCAL_AI_TASKS.includes(r.task as LocalAiTask)) throw new Error('Tarea no válida.');
  const task = r.task as LocalAiTask;
  let question: string | undefined;
  if (task === 'chat') {
    if (typeof r.question !== 'string' || r.question.trim().length === 0 || r.question.length > 4_000) {
      throw new Error('Pregunta no válida.');
    }
    question = r.question;
  }
  const history: LocalAiTurn[] = [];
  if (r.history !== undefined) {
    if (!Array.isArray(r.history) || r.history.length > 100) throw new Error('Historial no válido.');
    for (const turn of r.history as { role?: unknown; text?: unknown }[]) {
      if ((turn?.role !== 'user' && turn?.role !== 'assistant') || typeof turn.text !== 'string' || turn.text.length > 50_000) {
        throw new Error('Historial no válido.');
      }
      history.push({ role: turn.role, text: turn.text });
    }
  }
  return { requestId: parseId(r.requestId, 'Pedido'), task, workspaceId: parseId(r.workspaceId, 'Sesión'), question, history };
}

/** Rectángulo de una pestaña interna: números finitos, sin negativos y de tamaño razonable. */
export function parseBounds(value: unknown): { x: number; y: number; width: number; height: number } {
  const b = value as Record<string, unknown> | null;
  const keys = ['x', 'y', 'width', 'height'] as const;
  if (!b || typeof b !== 'object' || !keys.every(k => typeof b[k] === 'number' && Number.isFinite(b[k] as number))) {
    throw new Error('Posición de pestaña no válida.');
  }
  const [x, y, width, height] = keys.map(k => Math.max(0, Math.min(20_000, Math.round(b[k] as number))));
  return { x, y, width, height };
}

const MAX_OFFICE_JSON = 10_000_000;
/** Límites de la presentación: lo que cabe en una diapositiva sin desbordarse. */
const MAX_SLIDES = 20;
const MAX_TEXT = 600;
const MAX_NOTES = 1_500;
/** Los íconos llegan como PNG en data URL (los dibuja la interfaz). */
const ICON_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_ICON_BYTES = 300 * 1024;

const text = (value: unknown, max = MAX_TEXT): string => (typeof value === 'string' ? value.slice(0, max) : '');
const textList = (value: unknown, max = MAX_TEXT): string[] =>
  (Array.isArray(value) ? value : []).filter((v): v is string => typeof v === 'string').map(v => v.slice(0, max));

/** Una diapositiva del pedido: forma, diseño conocido y textos recortados. */
function parseSlide(value: unknown): PresentationSlide {
  const raw = value as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object' || typeof raw.title !== 'string') throw new Error('Diapositiva no válida.');
  const layout = ((SLIDE_LAYOUTS as readonly unknown[]).includes(raw.layout) ? raw.layout : 'bullets') as SlideLayout;
  const icon = ((INFOGRAPHIC_ICONS as readonly unknown[]).includes(raw.icon) ? raw.icon : 'idea') as InfographicIcon;
  const columns = (Array.isArray(raw.columns) ? raw.columns : [])
    .map(c => c as Record<string, unknown>)
    .filter(c => typeof c?.heading === 'string')
    .map(c => ({ heading: text(c.heading), bullets: textList(c.bullets) }));
  const stat = (raw.stat ?? {}) as Record<string, unknown>;
  return {
    layout,
    title: text(raw.title),
    icon,
    bullets: textList(raw.bullets),
    ...(columns.length === 2 ? { columns } : {}),
    ...(typeof stat.value === 'string' ? { stat: { value: text(stat.value, 40), label: text(stat.label, 120) } } : {}),
    ...(Array.isArray(raw.steps) ? { steps: textList(raw.steps) } : {}),
    ...(typeof raw.quote === 'string' ? { quote: text(raw.quote) } : {}),
    notes: text(raw.notes, MAX_NOTES),
  };
}

function parseDeck(value: unknown): PresentationContent {
  const deck = value as Record<string, unknown> | null;
  if (!deck || typeof deck !== 'object' || typeof deck.title !== 'string') throw new Error('Presentación no válida.');
  const slides = deck.slides;
  if (!Array.isArray(slides) || slides.length === 0 || slides.length > MAX_SLIDES) throw new Error('Presentación no válida.');
  return {
    title: text(deck.title, 200),
    subtitle: text(deck.subtitle, 300),
    slides: slides.map(parseSlide),
    takeaways: textList(deck.takeaways).slice(0, 6),
  };
}

/** Íconos del deck: solo PNG en data URL y de menos de 300 KB. */
function parseIcons(value: unknown): Partial<Record<InfographicIcon, string>> {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object') throw new Error('Íconos de la presentación no válidos.');
  const icons: Partial<Record<InfographicIcon, string>> = {};
  for (const [name, data] of Object.entries(value as Record<string, unknown>)) {
    if (!(INFOGRAPHIC_ICONS as readonly unknown[]).includes(name)) throw new Error('Íconos de la presentación no válidos.');
    if (typeof data !== 'string' || !ICON_DATA_URL.test(data)) throw new Error('Los íconos de la presentación deben ser PNG.');
    if (data.length * 0.75 > MAX_ICON_BYTES) throw new Error('Un ícono de la presentación es demasiado grande.');
    icons[name as InfographicIcon] = data;
  }
  return icons;
}

/** Valida el pedido de exportación a .pptx: título, tamaño, forma del deck e íconos. */
export function parseOfficeRequest(value: unknown): OfficeExportRequest {
  const req = value as Record<string, unknown> | null;
  if (!req || typeof req !== 'object') throw new Error('Pedido de exportación no válido.');
  if (JSON.stringify(req).length > MAX_OFFICE_JSON) throw new Error('El archivo es demasiado grande para exportarlo.');
  if (req.kind !== 'pptx') throw new Error('Tipo de archivo no válido.');
  return {
    kind: 'pptx',
    title: typeof req.title === 'string' ? req.title.slice(0, 100) : 'Archivo',
    deck: parseDeck(req.deck),
    icons: parseIcons(req.icons),
  };
}
