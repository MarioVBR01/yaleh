/**
 * @file slide-icons.ts
 * @description Íconos de las diapositivas como PNG (data URL). El proceso principal no tiene DOM
 * y PptxGenJS no dibuja SVG, así que la interfaz rasteriza el ícono de lucide con un <canvas>
 * (256 px, naranja de la marca) y lo manda junto con el deck.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SLIDE_BRAND, type InfographicIcon, type PresentationContent } from '@shared/presentation';
import { ICON_COMPONENTS } from './study-icons';

const SIZE = 256;

/** Cuánto se espera a que el navegador cargue el SVG, para que la descarga no se quede colgada. */
const LOAD_TIMEOUT_MS = 3000;

/** PNG del ícono, en naranja. Lanza si el navegador no puede dibujarlo. */
export async function iconToPng(name: InfographicIcon, size = SIZE): Promise<string> {
  // El canvas primero: si el entorno no lo tiene, no hay para qué cargar la imagen.
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo dibujar el ícono: sin canvas.');

  const svg = renderToStaticMarkup(
    createElement(ICON_COMPONENTS[name], { size, color: SLIDE_BRAND.accent, strokeWidth: 2 })
  );
  const image = new Image(size, size);
  await new Promise<void>((resolve, reject) => {
    const fail = () => reject(new Error(`No se pudo dibujar el ícono ${name}.`));
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);
    image.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    image.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  context.drawImage(image, 0, 0, size, size);
  return canvas.toDataURL('image/png');
}

/**
 * Los íconos que usa el deck, sin repetir. Si alguno no se puede dibujar, el .pptx sale sin ese
 * ícono (queda el círculo naranja): no vale la pena perder la descarga por eso.
 */
export async function buildDeckIcons(deck: PresentationContent): Promise<Partial<Record<InfographicIcon, string>>> {
  const icons: Partial<Record<InfographicIcon, string>> = {};
  for (const name of [...new Set(deck.slides.map(slide => slide.icon))]) {
    try {
      icons[name] = await iconToPng(name);
    } catch (err) {
      console.warn(`No se pudo preparar el ícono ${name} para el .pptx:`, err);
    }
  }
  return icons;
}
