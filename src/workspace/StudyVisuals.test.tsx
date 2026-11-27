/**
 * ORION #18: mapa mental, tabla e infografía (Gemini, con conexión).
 * La presentación tiene sus propias pruebas en SlideDeck.test.tsx.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '../store/appStore';
import { AppProvider } from '../context/AppContext';
import { parseStudyOutput } from '../ai/study-items';
import { createElectronMock, uninstallElectronMock } from '../test/electron-mock';
import { DataTable, Infographic, MindMap, tableToTsv } from './StudyVisuals';

const generateStudyItem = vi.fn();
vi.mock('../ai/gemini', async importOriginal => ({
  ...(await importOriginal<typeof import('../ai/gemini')>()),
  generateStudyItem: (...args: unknown[]) => generateStudyItem(...args),
}));

const { default: StudioColumn } = await import('./StudioColumn');

afterEach(() => {
  uninstallElectronMock();
  generateStudyItem.mockReset();
});

const TABLE = { title: 'Reptiles', columns: ['Especie', 'Vida'], rows: [['Tortuga', '80 años'], ['Iguana', '15 años']] };

describe('parseStudyOutput: tipos nuevos', () => {
  it('mapa mental, tabla, infografía y presentación válidos', () => {
    expect(parseStudyOutput('mindmap', JSON.stringify({ central: 'Reptiles', branches: [{ label: 'Tipos', children: ['Tortugas'] }, { label: 'Hábitat', children: [] }] })).kind).toBe('mindmap');
    expect(parseStudyOutput('table', JSON.stringify(TABLE)).data).toEqual(TABLE);
    const info = parseStudyOutput('infographic', JSON.stringify({ title: 'T', subtitle: 's', stats: [{ icon: 'nada', value: '80', label: 'años' }], points: [{ icon: 'book', text: 'Leen' }] }));
    expect(info.kind === 'infographic' && info.data.stats[0].icon).toBe('idea'); // ícono desconocido → idea
  });

  it('rechaza resultados incompletos', () => {
    expect(() => parseStudyOutput('mindmap', JSON.stringify({ central: 'x', branches: [] }))).toThrow();
    expect(() => parseStudyOutput('table', JSON.stringify({ columns: ['a'], rows: [] }))).toThrow();
  });
});

describe('visualizaciones', () => {
  it('mapa mental: tema central, ramas y subtemas', () => {
    render(<MindMap data={{ central: 'Reptiles', branches: [{ label: 'Tipos', children: ['Tortugas', 'Iguanas'] }, { label: 'Hábitat', children: ['Mar'] }] }} />);
    expect(screen.getByText('Reptiles')).toBeTruthy();
    expect(screen.getByText('Iguanas')).toBeTruthy();
  });

  it('tabla: encabezado fijo, filas alternadas y texto con tabulaciones para copiar', () => {
    render(<DataTable data={TABLE} />);
    expect(screen.getByText('Especie').closest('thead')!.className).toContain('sticky');
    const rows = screen.getByTestId('data-table').querySelectorAll('tbody tr');
    expect(rows[0].className).not.toContain('bg-surface-raised');
    expect(rows[1].className).toContain('bg-surface-raised');
    // El botón "Copiar" vive en el encabezado del visor, no en la tabla.
    expect(screen.queryByText('Copiar')).toBeNull();
    expect(tableToTsv(TABLE)).toBe('Especie\tVida\nTortuga\t80 años\nIguana\t15 años');
  });

  it('infografía: datos con íconos', () => {
    render(<Infographic data={{ title: 'Tortugas', subtitle: 'Datos', stats: [{ icon: 'clock', value: '80', label: 'años de vida' }], points: [{ icon: 'globe', text: 'Viven en todo el mundo' }] }} />);
    expect(screen.getByText('80')).toBeTruthy();
    expect(screen.getByText('Viven en todo el mundo')).toBeTruthy();
  });

});

describe('Estudio con conexión', () => {
  const online = {
    ...initialState,
    sessionMode: 'online' as const,
    connection: 'online' as const,
    workspaceId: 'ws1',
    uploadedFiles: [{ id: 'f1', name: 'a.txt', size: 1, type: 'text/plain', status: 'ready' } as never],
  };

  it('muestra los cuatro botones nuevos y el mapa mental generado', async () => {
    createElectronMock({ connection: 'online' }).install();
    generateStudyItem.mockResolvedValue({ kind: 'mindmap', data: { central: 'Reptiles', branches: [{ label: 'Tipos', children: [] }, { label: 'Hábitat', children: [] }] } });
    render(<AppProvider initial={online}><StudioColumn /></AppProvider>);
    for (const label of ['Mapa mental', 'Tabla', 'Infografía', 'Presentación']) {
      expect((screen.getByText(label).closest('button') as HTMLButtonElement).disabled).toBe(false);
    }
    fireEvent.click(screen.getByText('Mapa mental'));
    expect(await screen.findByTestId('mindmap')).toBeTruthy();
    expect(generateStudyItem).toHaveBeenCalledWith('mindmap', expect.anything());
  });

  it('si Gemini falla, muestra un error claro y la vista sigue', async () => {
    createElectronMock({ connection: 'online' }).install();
    generateStudyItem.mockRejectedValue(new Error('Failed to fetch'));
    render(<AppProvider initial={online}><StudioColumn /></AppProvider>);
    fireEvent.click(screen.getByText('Infografía'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/No hay conexión con el asistente/);
    expect(screen.getByText('Presentación')).toBeTruthy();
  });
});
