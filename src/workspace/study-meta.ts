/**
 * @file study-meta.ts
 * @description Datos comunes de los resultados de Estudio: ícono, nombre, detalle, antigüedad y
 * el texto que copia el botón "Copiar". Los usan la lista de la columna Estudio y el visor.
 */

import { Copy, FileBarChart, HelpCircle, Image, List, Network, Presentation as PresentationIcon, Table, type LucideIcon } from 'lucide-react';
import { STUDY_LABELS, type StudyContent, type StudyKind } from '../ai/study-items';
import { tableToTsv } from './StudyVisuals';

/** Un resultado generado en esta sesión. */
export interface StudyItem {
  id: string;
  content: StudyContent;
  createdAt: number;
}

/** Herramientas en el orden y con los nombres cortos del diseño (íconos de docs/diseno/README.md). */
export const ACTIONS: { kind: StudyKind; label: string; icon: LucideIcon }[] = [
  { kind: 'summary', label: 'Resumen', icon: List },
  { kind: 'flashcards', label: 'Tarjetas', icon: Copy },
  { kind: 'quiz', label: 'Cuestionario', icon: HelpCircle },
  { kind: 'report', label: 'Informe', icon: FileBarChart },
  { kind: 'mindmap', label: 'Mapa mental', icon: Network },
  { kind: 'table', label: 'Tabla', icon: Table },
  { kind: 'presentation', label: 'Presentación', icon: PresentationIcon },
  { kind: 'infographic', label: 'Infografía', icon: Image },
];

export const STUDY_ICONS = Object.fromEntries(ACTIONS.map(a => [a.kind, a.icon])) as Record<StudyKind, LucideIcon>;

/** Detalle de un resultado: cuántos elementos tiene. */
export function itemDetail(content: StudyContent): string | null {
  switch (content.kind) {
    case 'summary':
      return `${content.data.keyPoints.length} ideas clave`;
    case 'flashcards':
      return `${content.data.cards.length} tarjetas`;
    case 'quiz':
      return `${content.data.questions.length} preguntas`;
    case 'mindmap':
      return `${content.data.branches.length} ramas`;
    case 'table':
      return `${content.data.rows.length} filas`;
    case 'presentation':
      return `${content.data.slides.length} diapositivas`;
    case 'infographic':
      return `${content.data.points.length} puntos`;
    default:
      return null;
  }
}

/** Título del resultado para el encabezado del visor: el que puso la IA, o el nombre de la herramienta. */
export function itemTitle(content: StudyContent): string {
  switch (content.kind) {
    case 'summary':
    case 'table':
    case 'infographic':
    case 'presentation':
      return content.data.title;
    case 'mindmap':
      return content.data.central;
    default:
      return STUDY_LABELS[content.kind];
  }
}

export function timeAgo(createdAt: number, now = Date.now()): string {
  const minutes = Math.floor((now - createdAt) / 60_000);
  return minutes < 1 ? 'recién' : `hace ${minutes} min`;
}

/** Texto que copia el botón "Copiar" del visor. null = ese tipo no se copia. */
export function copyTextFor(content: StudyContent): string | null {
  switch (content.kind) {
    case 'summary':
      return [content.data.title, '', content.data.overview, '', ...content.data.keyPoints.map(p => `• ${p}`)].join('\n');
    case 'report':
      return content.data;
    case 'table':
      return tableToTsv(content.data);
    default:
      return null;
  }
}
