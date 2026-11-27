/**
 * @file presentation.ts
 * @description Contenido de la presentación y los íconos que la app sabe dibujar.
 * La IA entrega el contenido en JSON validado y la app lo dibuja con la marca de YALEH: la vista
 * previa del visor (HTML) y el archivo .pptx (proceso principal) arman la misma secuencia de
 * diapositivas con `deckSlides`, así lo que el estudiante ve en la sesión es lo que descarga.
 * Lo usan la interfaz y el proceso principal: no debe importar nada de Node ni del DOM.
 */

/** Íconos que la app sabe dibujar en la infografía y en las diapositivas. */
export const INFOGRAPHIC_ICONS = ['book', 'clock', 'chart', 'idea', 'target', 'people', 'globe', 'check', 'warning', 'calendar', 'money', 'science'] as const;
export type InfographicIcon = (typeof INFOGRAPHIC_ICONS)[number];

/** Diseños de diapositiva. Si a uno le falta su contenido, se dibuja como `bullets`. */
export const SLIDE_LAYOUTS = ['bullets', 'two-columns', 'big-number', 'steps', 'quote'] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export interface PresentationSlide {
  layout: SlideLayout;
  title: string;
  icon: InfographicIcon;
  /** 'bullets': de 2 a 4. También acompañan a 'big-number'. */
  bullets: string[];
  /** 'two-columns': exactamente 2. */
  columns?: { heading: string; bullets: string[] }[];
  /** 'big-number': una cifra real de las fuentes. */
  stat?: { value: string; label: string };
  /** 'steps': de 3 a 5 pasos. */
  steps?: string[];
  /** 'quote': una frase o idea central de las fuentes. */
  quote?: string;
  /** Notas del orador: qué explicar en esta diapositiva. */
  notes: string;
}

export interface PresentationContent {
  title: string;
  subtitle: string;
  slides: PresentationSlide[];
  /** 3 ideas para la diapositiva "Para recordar". */
  takeaways: string[];
}

/**
 * Marca de las diapositivas: fija, como el panel del login. No usa los tokens del tema porque el
 * .pptx no tiene modo claro ni oscuro y la vista previa debe verse igual.
 */
export const SLIDE_BRAND = {
  /** Fondo de la portada, la cita y "Para recordar". */
  ink: '#0B0B0F',
  accent: '#F7941D',
  white: '#FFFFFF',
  /** Fondo claro de las diapositivas de contenido. */
  warmGray: '#F5F3EF',
  text: '#1A1A1A',
  /** Textos secundarios y el pie. */
  gray: '#8A8A8A',
} as const;

/** Una diapositiva de la secuencia final: las de la IA más las que arma la app. */
export type DeckSlide =
  | { kind: 'cover' }
  | { kind: 'agenda'; titles: string[] }
  | { kind: 'content'; slide: PresentationSlide; number: number }
  | { kind: 'takeaways'; takeaways: string[] };

/**
 * Secuencia completa: portada, contenido (agenda armada por la app, no por la IA), las
 * diapositivas del deck y "Para recordar" si la IA dio ideas.
 */
export function deckSlides(deck: PresentationContent): DeckSlide[] {
  const slides: DeckSlide[] = [{ kind: 'cover' }, { kind: 'agenda', titles: deck.slides.map(s => s.title) }];
  deck.slides.forEach((slide, i) => slides.push({ kind: 'content', slide, number: i + 1 }));
  if (deck.takeaways.length > 0) slides.push({ kind: 'takeaways', takeaways: deck.takeaways });
  return slides;
}

/**
 * Tamaño de letra (en puntos) según el largo del texto, para que nunca se salga de su cuadro.
 * Lo usan el .pptx (PowerPoint aplica `fit: 'shrink'` recién cuando se edita la diapositiva) y la
 * vista previa, así las dos se ven igual.
 */
export function fitFontSize(text: string, max: number, min: number, idealChars: number): number {
  if (text.length <= idealChars) return max;
  return Math.max(min, Math.round((max * idealChars) / text.length));
}

/** Diapositivas con fondo oscuro de marca (las demás van sobre el gris cálido). */
export const isDarkSlide = (slide: DeckSlide): boolean =>
  slide.kind === 'cover' || slide.kind === 'takeaways' || (slide.kind === 'content' && slide.slide.layout === 'quote');
