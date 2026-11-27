/**
 * Visor de Estudio (como en NotebookLM): un resultado se abre dentro de la columna y, con
 * "Expandir el visor", Estudio ocupa todo el ancho del espacio de trabajo.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { initialState, type AppState } from '../store/appStore';
import { createElectronMock, uninstallElectronMock } from '../test/electron-mock';

const generateStudyItem = vi.fn();
vi.mock('../ai/gemini', async importOriginal => ({
  ...(await importOriginal<typeof import('../ai/gemini')>()),
  generateStudyItem: (...args: unknown[]) => generateStudyItem(...args),
}));

const { default: WorkspaceView } = await import('./WorkspaceView');

afterEach(() => {
  uninstallElectronMock();
  generateStudyItem.mockReset();
});

const SUMMARY = {
  kind: 'summary',
  data: { title: 'Qué es NumPy', overview: 'Una librería de Python.', keyPoints: ['Arreglos', 'Operaciones vectorizadas'] },
};

const files = [{ id: 'f1', name: 'numpy.pdf', size: 10, type: 'application/pdf', status: 'ready', charCount: 100 }] as AppState['uploadedFiles'];

function renderWorkspace() {
  createElectronMock({ connection: 'online' }).install();
  return render(
    <AppProvider
      initial={{ ...initialState, phase: 'kiosk', sessionMode: 'online', connection: 'online', workspaceId: 'w1', uploadedFiles: files }}
    >
      <WorkspaceView />
    </AppProvider>
  );
}

/** Genera un resumen: al terminar se abre solo en el visor. */
async function generateSummary() {
  generateStudyItem.mockResolvedValue(SUMMARY);
  fireEvent.click(screen.getByText('Resumen'));
  return screen.findByTestId('study-viewer');
}

const section = (label: string) => document.querySelector(`section[aria-label="${label}"]`)!;

describe('visor de Estudio', () => {
  it('se abre solo al generar, "←" vuelve a las herramientas y un clic en la fila lo vuelve a abrir', async () => {
    renderWorkspace();
    const viewer = await generateSummary();
    // El encabezado trae el título del resultado y su detalle; el contenido, las ideas clave.
    expect(viewer.textContent).toContain('Qué es NumPy');
    expect(viewer.textContent).toContain('2 ideas clave');
    expect(screen.getByText('Operaciones vectorizadas')).toBeTruthy();
    // Mientras está abierto, las herramientas y la lista no se ven.
    expect(screen.queryByText('Cuestionario')).toBeNull();

    fireEvent.click(screen.getByLabelText('Volver a Estudio'));
    expect(screen.getByText('Cuestionario')).toBeTruthy();
    // La lista son filas compactas, sin acordeones: no se ve el contenido.
    expect(screen.queryByText('Operaciones vectorizadas')).toBeNull();

    fireEvent.click(screen.getByTestId('study-item'));
    expect(screen.getByTestId('study-viewer')).toBeTruthy();
  });

  it('expandir el visor oculta Fuentes y Chat sin desmontarlos', async () => {
    renderWorkspace();
    await generateSummary();
    expect(section('Fuentes').className).toContain('lg:flex');

    fireEvent.click(screen.getByLabelText('Expandir el visor'));
    expect(section('Fuentes').className).toContain('hidden');
    expect(section('Fuentes').className).not.toContain('lg:flex');
    expect(section('Chat').className).toContain('hidden');
    expect(section('Estudio').className).toContain('flex');
    // Siguen montados: lo que el chat tenga a medio escribir no se pierde.
    expect(screen.getByPlaceholderText('Escribe tu pregunta…')).toBeTruthy();
    expect(screen.getByTestId('sources-column')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Contraer el visor'));
    expect(section('Fuentes').className).toContain('lg:flex');
  });

  it('Esc contrae el visor, salvo con el foco en un campo de texto', async () => {
    renderWorkspace();
    await generateSummary();
    fireEvent.click(screen.getByLabelText('Expandir el visor'));

    // Escribiendo una nota, Esc no hace nada.
    fireEvent.keyDown(screen.getByPlaceholderText('Escribe una nota…'), { key: 'Escape' });
    expect(screen.getByLabelText('Contraer el visor')).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByLabelText('Expandir el visor')).toBeTruthy();
    expect(section('Fuentes').className).toContain('lg:flex');
  });

  it('con el visor abierto las notas se pliegan en una barra al pie', async () => {
    renderWorkspace();
    await generateSummary();
    const notes = screen.getByTestId('notes-box');
    const bar = notes.querySelector('button')!;
    expect(bar.textContent).toContain('Notas');
    expect(bar.getAttribute('aria-expanded')).toBe('false');
    expect(notes.querySelector('textarea')!.parentElement!.className).toContain('hidden');

    fireEvent.click(bar);
    expect(bar.getAttribute('aria-expanded')).toBe('true');
    expect(notes.querySelector('textarea')!.parentElement!.className).not.toContain('hidden');
  });

  it('el resumen se copia desde el encabezado del visor', async () => {
    const writeText = vi.fn(async (_text: string) => {});
    Object.assign(navigator, { clipboard: { writeText } });
    renderWorkspace();
    await generateSummary();
    fireEvent.click(screen.getByText('Copiar'));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toContain('• Arreglos');
    expect(await screen.findByText('Copiado')).toBeTruthy();
  });
});
