/**
 * @file studio-viewer.ts
 * @description Estado compartido del visor de Estudio (como en NotebookLM): un resultado se abre
 * en un visor dentro de la columna y, con "Expandir el visor", Estudio ocupa todo el ancho del
 * espacio de trabajo. Lo provee WorkspaceView (es quien controla las tres columnas) y lo usan
 * StudioColumn y el visor. Aquí también viven los atajos de teclado de estas vistas.
 */

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';

export interface StudioViewerContextValue {
  /** Estudio ocupa todo el ancho: Fuentes y Chat se ocultan con CSS, sin desmontarse. */
  expanded: boolean;
  setExpanded: (value: boolean) => void;
  /** false en pantallas angostas (las columnas son pestañas): el visor ya ocupa todo el ancho. */
  canExpand: boolean;
}

const StudioViewerContext = createContext<StudioViewerContextValue>({
  expanded: false,
  setExpanded: () => {},
  canExpand: false,
});

export const StudioViewerProvider = StudioViewerContext.Provider;

export const useStudioViewer = (): StudioViewerContextValue => useContext(StudioViewerContext);

/** Breakpoint `lg` de Tailwind: desde aquí se ven las tres columnas a la vez. */
export const WIDE_MIN_WIDTH = 1024;

/**
 * Pantalla ancha (tres columnas). Se mide con `innerWidth` y no con `matchMedia` porque el ancho
 * es el mismo dato que usa Tailwind y se puede comprobar en las pruebas.
 */
export function useWideScreen(): boolean {
  const [wide, setWide] = useState(() => window.innerWidth >= WIDE_MIN_WIDTH);
  useEffect(() => {
    const update = () => setWide(window.innerWidth >= WIDE_MIN_WIDTH);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return wide;
}

/**
 * El espacio de trabajo está en pantalla. El kiosko deja montadas todas las pestañas y oculta
 * las inactivas con `display:none` (KioskLayout), así que el estado dice cuál se ve.
 */
export function useWorkspaceOnScreen(): boolean {
  const { state } = useApp();
  const active = state.tabs.find(tab => tab.id === state.activeTabId);
  return !active || active.type === 'dashboard';
}

/** El foco está en un campo de texto (las notas, el chat): los atajos no deben actuar. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== 'string') return false;
  if (element.isContentEditable) return true;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName);
}

/**
 * Atajos de teclado de las vistas de Estudio. No actúan con el foco en un campo de texto
 * ni cuando el espacio de trabajo no está en pantalla.
 */
export function useStudyKeys(handler: (event: KeyboardEvent) => void, enabled = true): void {
  const onScreen = useWorkspaceOnScreen();
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!enabled || !onScreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      latest.current(event);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onScreen]);
}
