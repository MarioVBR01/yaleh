/**
 * Presentación con diseño: el contenido que valida la app, la vista previa de las diapositivas
 * (lo único que el estudiante ve en el kiosko) y la descarga del .pptx.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deckSlides, type PresentationContent, type PresentationSlide } from '@shared/presentation';
import { AppProvider } from '../context/AppContext';
import { initialState } from '../store/appStore';
import { parseStudyOutput } from '../ai/study-items';
import { createElectronMock, uninstallElectronMock } from '../test/electron-mock';
import { Presentation, PptxDownloadButton, SlidePreview, savedFolderLabel } from './SlideDeck';

afterEach(() => {
  uninstallElectronMock();
});

const slide = (extra: Partial<PresentationSlide>): PresentationSlide => ({
  layout: 'bullets',
  title: 'Qué es NumPy',
  icon: 'book',
  bullets: ['Arreglos', 'Operaciones vectorizadas'],
  notes: 'Explica qué resuelve la librería.',
  ...extra,
});

const DECK: PresentationContent = {
  title: 'NumPy',
  subtitle: 'La librería de cálculo de Python',
  slides: [
    slide({}),
    slide({ layout: 'two-columns', title: 'Listas y arreglos', columns: [
      { heading: 'Listas', bullets: ['Lentas'] },
      { heading: 'Arreglos', bullets: ['Rápidos'] },
    ] }),
    slide({ layout: 'big-number', title: 'Cuánto más rápido', stat: { value: '50x', label: 'más rápido que las listas' } }),
    slide({ layout: 'steps', title: 'Cómo se usa', steps: ['Instalar', 'Importar', 'Crear el arreglo'] }),
    slide({ layout: 'quote', title: 'Idea central', quote: 'Un arreglo es un bloque de memoria con forma.' }),
  ],
  takeaways: ['Arreglos homogéneos', 'Operaciones vectorizadas', 'Base de pandas'],
};

const inApp = (ui: React.ReactNode) => render(<AppProvider initial={{ ...initialState, phase: 'kiosk' }}>{ui}</AppProvider>);

describe('parseStudyOutput: presentación con diseños', () => {
  it('acepta los cinco diseños, el subtítulo, las notas y las ideas para recordar', () => {
    const raw = JSON.stringify({
      title: 'NumPy',
      subtitle: 'Cálculo en Python',
      takeaways: ['Una idea', 'Otra'],
      slides: [
        { layout: 'two-columns', title: 'A', icon: 'globe', bullets: [], notes: 'n', columns: [{ heading: 'H1', bullets: ['a'] }, { heading: 'H2', bullets: ['b'] }] },
        { layout: 'big-number', title: 'B', icon: 'clock', bullets: ['x'], notes: '', stat: { value: '80', label: 'años' } },
        { layout: 'steps', title: 'C', icon: 'target', bullets: [], notes: '', steps: ['1', '2', '3'] },
        { layout: 'quote', title: 'D', icon: 'idea', bullets: [], notes: '', quote: 'Una frase' },
        { layout: 'bullets', title: 'E', icon: 'book', bullets: ['a', 'b'], notes: 'n' },
      ],
    });
    const result = parseStudyOutput('presentation', raw);
    if (result.kind !== 'presentation') throw new Error('tipo inesperado');
    expect(result.data.subtitle).toBe('Cálculo en Python');
    expect(result.data.takeaways).toEqual(['Una idea', 'Otra']);
    expect(result.data.slides.map(s => s.layout)).toEqual(['two-columns', 'big-number', 'steps', 'quote', 'bullets']);
    expect(result.data.slides[0].columns).toHaveLength(2);
    expect(result.data.slides[4].notes).toBe('n');
  });

  it('un diseño incompleto o desconocido se dibuja como "bullets", y el ícono inventado pasa a "idea"', () => {
    const raw = JSON.stringify({
      title: 'P',
      slides: [
        { layout: 'big-number', title: 'Sin cifra', icon: 'nada', bullets: ['a'] },
        { layout: 'two-columns', title: 'Una sola columna', columns: [{ heading: 'H', bullets: [] }] },
        { layout: 'collage', title: 'Diseño inventado', bullets: ['a'] },
        { layout: 'quote', title: 'Sin frase' },
      ],
    });
    const result = parseStudyOutput('presentation', raw);
    if (result.kind !== 'presentation') throw new Error('tipo inesperado');
    expect(result.data.slides.map(s => s.layout)).toEqual(['bullets', 'bullets', 'bullets', 'bullets']);
    expect(result.data.slides[0].icon).toBe('idea');
    expect(result.data.slides[0].stat).toBeUndefined();
  });

  it('una presentación con la forma anterior (solo título y viñetas) sigue siendo válida', () => {
    const result = parseStudyOutput('presentation', JSON.stringify({ title: 'P', slides: [{ title: 'Uno', bullets: ['a'] }] }));
    if (result.kind !== 'presentation') throw new Error('tipo inesperado');
    expect(result.data.slides[0]).toMatchObject({ layout: 'bullets', title: 'Uno', bullets: ['a'], icon: 'idea', notes: '' });
    expect(result.data.subtitle).toBe('');
    expect(result.data.takeaways).toEqual([]);
  });

  it('rechaza una presentación sin título o sin diapositivas', () => {
    expect(() => parseStudyOutput('presentation', JSON.stringify({ title: 'x', slides: [] }))).toThrow();
    expect(() => parseStudyOutput('presentation', JSON.stringify({ slides: [{ title: 'a' }] }))).toThrow();
  });
});

describe('vista previa de las diapositivas', () => {
  it('la secuencia es portada + contenido + el deck + "Para recordar"', () => {
    expect(deckSlides(DECK).map(s => s.kind)).toEqual(['cover', 'agenda', 'content', 'content', 'content', 'content', 'content', 'takeaways']);
  });

  it('la portada lleva el título, el subtítulo y la marca; 16:9 y colores fijos', () => {
    render(<SlidePreview item={{ kind: 'cover' }} deck={DECK} number={1} now={new Date(2026, 10, 26)} />);
    const preview = screen.getByTestId('slide-preview');
    expect(preview.style.aspectRatio).toBe('16 / 9');
    expect(preview.style.background).toBe('rgb(11, 11, 15)'); // negro de la marca, no el token del tema
    expect(preview.textContent).toContain('NumPy');
    expect(preview.textContent).toContain('La librería de cálculo de Python');
    expect(preview.textContent).toContain('YALEH · 26 de noviembre de 2026');
  });

  it('cada diseño dibuja lo suyo', () => {
    const { rerender } = render(<SlidePreview item={{ kind: 'content', slide: DECK.slides[1], number: 2 }} deck={DECK} number={4} />);
    expect(screen.getByTestId('slide-preview').textContent).toContain('Listas');
    rerender(<SlidePreview item={{ kind: 'content', slide: DECK.slides[2], number: 3 }} deck={DECK} number={5} />);
    expect(screen.getByTestId('slide-preview').textContent).toContain('50x');
    rerender(<SlidePreview item={{ kind: 'content', slide: DECK.slides[3], number: 4 }} deck={DECK} number={6} />);
    expect(screen.getByTestId('slide-preview').textContent).toContain('Importar');
    rerender(<SlidePreview item={{ kind: 'content', slide: DECK.slides[4], number: 5 }} deck={DECK} number={7} />);
    const quote = screen.getByTestId('slide-preview');
    expect(quote.textContent).toContain('Un arreglo es un bloque de memoria con forma.');
    expect(quote.style.background).toBe('rgb(11, 11, 15)'); // la cita va sobre el fondo oscuro
    rerender(<SlidePreview item={{ kind: 'agenda', titles: DECK.slides.map(s => s.title) }} deck={DECK} number={2} />);
    expect(screen.getByTestId('slide-preview').textContent).toContain('Contenido');
  });

  it('el pie lleva el título y el número; la portada no tiene pie', () => {
    const { rerender } = render(<SlidePreview item={{ kind: 'takeaways', takeaways: DECK.takeaways }} deck={DECK} number={8} />);
    expect(screen.getByTestId('slide-preview').textContent).toContain('Para recordar');
    expect(screen.getByTestId('slide-preview').textContent).toContain('8');
    rerender(<SlidePreview item={{ kind: 'cover' }} deck={DECK} number={1} />);
    expect(screen.getByTestId('slide-preview').textContent).not.toMatch(/NumPy1$/);
  });
});

describe('visor de la presentación', () => {
  it('una diapositiva a la vez, con flechas, el teclado y el contador', () => {
    inApp(<Presentation data={DECK} />);
    expect(screen.getByTestId('slide-counter').textContent).toBe('1 / 8');
    fireEvent.click(screen.getByLabelText('Diapositiva siguiente'));
    expect(screen.getByTestId('slide-counter').textContent).toBe('2 / 8');
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    expect(screen.getByTestId('slide-counter').textContent).toBe('3 / 8');
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    expect(screen.getByTestId('slide-counter').textContent).toBe('2 / 8');
    // Solo se dibuja la diapositiva actual (sin la tira de miniaturas).
    expect(screen.getAllByTestId('slide-preview')).toHaveLength(1);
  });

  it('las flechas no actúan con el foco en un campo de texto', () => {
    inApp(
      <>
        <textarea placeholder="nota" />
        <Presentation data={DECK} />
      </>
    );
    fireEvent.keyDown(screen.getByPlaceholderText('nota'), { key: 'ArrowRight' });
    expect(screen.getByTestId('slide-counter').textContent).toBe('1 / 8');
  });

  it('expandido: tira de miniaturas para saltar y las notas del orador, plegables', () => {
    inApp(<Presentation data={DECK} expanded />);
    const strip = screen.getByTestId('slide-strip');
    expect(strip.querySelectorAll('button')).toHaveLength(8);
    fireEvent.click(screen.getByLabelText('Ir a la diapositiva 3'));
    expect(screen.getByTestId('slide-counter').textContent).toBe('3 / 8');
    // La 3 es la primera del deck: trae notas del orador.
    expect(screen.getByText('Explica qué resuelve la librería.')).toBeTruthy();
    fireEvent.click(screen.getByText('Notas del orador'));
    expect(screen.queryByText('Explica qué resuelve la librería.')).toBeNull();
  });
});

describe('descarga del .pptx', () => {
  it('manda el deck y los íconos, y avisa la carpeta en lugar de la ruta larga', async () => {
    const mock = createElectronMock();
    mock.install();
    render(<PptxDownloadButton data={DECK} />);
    fireEvent.click(screen.getByText('Descargar .pptx'));
    await waitFor(() => expect(mock.api.exportOffice).toHaveBeenCalled());
    const request = (mock.api.exportOffice as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(request.kind).toBe('pptx');
    expect(request.deck.slides).toHaveLength(5);
    expect(request.deck.takeaways).toHaveLength(3);
    // Sin canvas (jsdom) los íconos no se pueden rasterizar: la descarga sigue igual.
    expect(request.icons).toEqual({});

    const saved = await screen.findByRole('status');
    expect(saved.textContent).toMatch(/^Guardada en /);
    expect(saved.textContent).not.toMatch(/\.pptx$/); // la ruta completa queda en la ayuda emergente
    expect(saved.getAttribute('title')).toMatch(/\.pptx$/);
  });

  it('savedFolderLabel deja las dos últimas carpetas', () => {
    expect(savedFolderLabel('C:\\Users\\ana\\Documentos\\YALEH\\Reptiles.pptx')).toBe('Documentos\\YALEH');
  });
});
