// @vitest-environment node
/**
 * Exportación a .pptx de la presentación de Gemini (los editores de ofimática se eliminaron,
 * ORION #12): tema de YALEH, cantidad de diapositivas, notas del orador, nombre del archivo y
 * guardado sin sobrescribir. También la validación del pedido que llega por IPC.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deckSlides, type PresentationContent, type PresentationSlide } from '../../shared/presentation';
import { parseOfficeRequest } from '../ipc/validate';
import { buildPptx, exportFileName, exportOfficeFile, saveUnique } from './export';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaleh-office-'));
});
afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const slide = (extra: Partial<PresentationSlide>): PresentationSlide => ({
  layout: 'bullets',
  title: 'Introducción',
  icon: 'book',
  bullets: ['Las tortugas', 'Viven mucho'],
  notes: 'Presenta el tema y de dónde salen los datos.',
  ...extra,
});

/** Un deck con los 5 diseños. */
const DECK: PresentationContent = {
  title: 'Las tortugas',
  subtitle: 'Qué son y cómo viven',
  slides: [
    slide({}),
    slide({ layout: 'two-columns', title: 'Mar y tierra', icon: 'globe', columns: [
      { heading: 'Marinas', bullets: ['Nadan', 'Ponen huevos en la arena'] },
      { heading: 'Terrestres', bullets: ['Caminan despacio'] },
    ] }),
    slide({ layout: 'big-number', title: 'Cuánto viven', icon: 'clock', stat: { value: '80', label: 'años de vida' } }),
    slide({ layout: 'steps', title: 'Cómo nacen', icon: 'target', steps: ['Ponen huevos', 'Incuban', 'Van al mar'] }),
    slide({ layout: 'quote', title: 'Idea central', icon: 'idea', quote: 'Una especie que sobrevivió a los dinosaurios.' }),
  ],
  takeaways: ['Son reptiles antiguos', 'Viven mucho', 'Hay marinas y terrestres'],
};

describe('exportación a .pptx', () => {
  it('portada + contenido + el deck + "Para recordar", con las notas del orador', async () => {
    const zip = await JSZip.loadAsync(await buildPptx(DECK, {}, new Date(2026, 10, 26, 10, 0, 0)));
    const slides = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    // 1 portada + 1 contenido + 5 del deck + 1 "Para recordar"
    expect(slides).toHaveLength(deckSlides(DECK).length);
    expect(slides).toHaveLength(8);

    const cover = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(cover).toContain('Las tortugas');
    expect(cover).toContain('26 de noviembre de 2026');
    // La agenda la arma la app con los títulos del deck.
    const agenda = await zip.file('ppt/slides/slide2.xml')!.async('string');
    expect(agenda).toContain('Contenido');
    expect(agenda).toContain('Mar y tierra');
    // Las notas del orador van en su propia parte del archivo.
    const notes = await zip.file('ppt/notesSlides/notesSlide3.xml')!.async('string');
    expect(notes).toContain('Presenta el tema');
    // Cierre con las ideas para recordar.
    expect(await zip.file('ppt/slides/slide8.xml')!.async('string')).toContain('Para recordar');
  });

  it('el tema: dos patrones de diapositiva, Segoe UI y los colores de la marca', async () => {
    const zip = await JSZip.loadAsync(await buildPptx(DECK));
    const masters = Object.keys(zip.files).filter(name => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(name));
    expect(masters.length).toBeGreaterThanOrEqual(2);
    const cover = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(cover).toContain('Segoe UI');
    expect(cover).toContain('F7941D'); // naranja de YALEH
  });

  it('sin "Para recordar" si la IA no dio ideas, y una presentación con la forma anterior sigue saliendo', async () => {
    const simple: PresentationContent = { title: 'P', subtitle: '', slides: [slide({ notes: '' })], takeaways: [] };
    const zip = await JSZip.loadAsync(await buildPptx(simple));
    const slides = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    expect(slides).toHaveLength(3); // portada + contenido + 1
  });

  it('el ícono del deck va como imagen en el archivo', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
    const zip = await JSZip.loadAsync(await buildPptx(DECK, { book: png }));
    expect(Object.keys(zip.files).some(name => name.startsWith('ppt/media/image'))).toBe(true);
  });

  it('nombre con fecha y hora, sin caracteres inválidos en Windows', () => {
    expect(exportFileName('Mi informe: final?', 'pptx', new Date(2026, 9, 3, 15, 7, 9))).toBe('Mi informe final 2026-10-03 15-07-09.pptx');
    expect(exportFileName('   ', 'pdf', new Date(2026, 0, 1, 0, 0, 0))).toBe('Archivo 2026-01-01 00-00-00.pdf');
  });

  it('no sobrescribe archivos existentes', () => {
    const first = saveUnique(dir, 'a.pptx', Buffer.from('1'));
    const second = saveUnique(dir, 'a.pptx', Buffer.from('2'));
    expect(path.basename(first)).toBe('a.pptx');
    expect(path.basename(second)).toBe('a (2).pptx');
    expect(fs.readFileSync(first, 'utf8')).toBe('1');
  });

  it('exportOfficeFile guarda en la carpeta indicada (creándola) y devuelve la ruta', async () => {
    const target = path.join(dir, 'Documentos', 'YALEH');
    const saved = await exportOfficeFile({ kind: 'pptx', title: 'Tortugas', deck: DECK, icons: {} }, target, new Date(2026, 9, 3, 10, 0, 0));
    expect(saved).toBe(path.join(target, 'Tortugas 2026-10-03 10-00-00.pptx'));
    expect(fs.existsSync(saved)).toBe(true);
  });
});

describe('parseOfficeRequest', () => {
  const request = (extra: Record<string, unknown> = {}) => ({ kind: 'pptx', title: 'P', deck: DECK, icons: {}, ...extra });
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

  it('acepta una presentación válida con sus íconos', () => {
    const parsed = parseOfficeRequest(request({ icons: { book: PNG } }));
    expect(parsed.kind).toBe('pptx');
    expect(parsed.deck.slides).toHaveLength(5);
    expect(parsed.deck.slides[1].columns).toHaveLength(2);
    expect(parsed.icons.book).toBe(PNG);
  });

  it('un diseño desconocido pasa a "bullets" y los textos se recortan', () => {
    const long = 'a'.repeat(900);
    const parsed = parseOfficeRequest(
      request({ deck: { ...DECK, slides: [{ layout: 'collage', title: long, icon: 'nada', bullets: [long], notes: long }] } })
    );
    expect(parsed.deck.slides[0].layout).toBe('bullets');
    expect(parsed.deck.slides[0].icon).toBe('idea');
    expect(parsed.deck.slides[0].title).toHaveLength(600);
    expect(parsed.deck.slides[0].notes).toHaveLength(900);
  });

  it.each([
    ['tipo desconocido', { kind: 'exe', title: 'x' }],
    ['documento (ya no existe el editor)', { kind: 'docx', title: 'x', document: { type: 'doc' } }],
    ['hoja de cálculo (ya no existe el editor)', { kind: 'xlsx', title: 'x', rows: [['1']] }],
    ['presentación sin diapositivas', { kind: 'pptx', title: 'x', deck: { title: 'x', slides: [] } }],
    ['presentación sin deck', { kind: 'pptx', title: 'x' }],
    ['más de 20 diapositivas', { kind: 'pptx', title: 'x', deck: { title: 'x', slides: Array.from({ length: 21 }, () => ({ title: 'a' })) } }],
    ['una diapositiva sin título', { kind: 'pptx', title: 'x', deck: { title: 'x', slides: [{ bullets: ['a'] }] } }],
    ['un ícono que no es PNG', { kind: 'pptx', title: 'x', deck: DECK, icons: { book: 'data:image/svg+xml,<svg/>' } }],
    ['un ícono con un nombre inventado', { kind: 'pptx', title: 'x', deck: DECK, icons: { collage: PNG } }],
  ])('rechaza %s', (_name, req) => {
    expect(() => parseOfficeRequest(req)).toThrow();
  });

  it('rechaza un ícono de más de 300 KB', () => {
    const huge = `data:image/png;base64,${'A'.repeat(420_000)}`;
    expect(() => parseOfficeRequest(request({ icons: { book: huge } }))).toThrow(/demasiado grande/);
  });
});
