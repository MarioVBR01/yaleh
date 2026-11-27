/**
 * Mapa mental como diagrama: árbol horizontal con líneas curvas en el visor expandido y árbol
 * vertical con sangría en la columna. Los mismos datos sirven con IA Local.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MindMapContent } from '../ai/study-items';
import MindMapTree, { layoutMindMap, wrapText } from './MindMapTree';

const DATA: MindMapContent = {
  central: 'NumPy',
  branches: [
    { label: 'Arreglos', children: ['Una sola clase de dato', 'Forma y dimensiones'] },
    { label: 'Operaciones', children: ['Vectorizadas', 'Difusión (broadcasting)', 'Álgebra lineal'] },
    { label: 'Dónde se usa', children: [] },
  ],
};

describe('medidas del diagrama', () => {
  it('parte el texto en líneas sin cortar palabras', () => {
    expect(wrapText('Una sola clase de dato por arreglo', 14)).toEqual(['Una sola clase', 'de dato por', 'arreglo']);
    expect(wrapText('', 10)).toEqual(['']);
  });

  it('cada rama ocupa el alto de sus subtemas y el tema central queda centrado', () => {
    const { central, branches, height } = layoutMindMap(DATA, new Set());
    // Las tres columnas: central, ramas y subtemas, de izquierda a derecha.
    expect(central.x).toBeLessThan(branches[0].x);
    expect(branches[0].x).toBeLessThan(branches[0].children[0].x);
    // La rama de 3 subtemas ocupa más alto que la de 2.
    const span = (i: number) => branches[i].children.reduce((sum, c) => sum + c.h, 0);
    expect(span(1)).toBeGreaterThan(span(0));
    // Los subtemas de una rama no se superponen.
    const [first, second] = branches[0].children;
    expect(first.y + first.h).toBeLessThanOrEqual(second.y);
    // El central queda a media altura.
    expect(Math.round(central.y + central.h / 2)).toBe(Math.round(height / 2));
  });

  it('una rama plegada no ocupa el alto de sus subtemas', () => {
    const open = layoutMindMap(DATA, new Set());
    const closed = layoutMindMap(DATA, new Set([0, 1, 2]));
    expect(closed.branches[0].children).toHaveLength(0);
    expect(closed.height).toBeLessThan(open.height);
  });
});

describe('mapa mental en el visor', () => {
  it('en la columna: árbol vertical con sangría, y una rama se pliega', () => {
    render(<MindMapTree data={DATA} />);
    expect(screen.getByText('NumPy')).toBeTruthy();
    expect(screen.getByText('Vectorizadas')).toBeTruthy();
    const branch = screen.getByText('Operaciones').closest('button')!;
    expect(branch.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(branch);
    expect(branch.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Vectorizadas')).toBeNull();
    expect(screen.getByText('+3')).toBeTruthy();
    // Los otros subtemas siguen ahí.
    expect(screen.getByText('Forma y dimensiones')).toBeTruthy();
  });

  it('expandido: un SVG con las líneas curvas y las ramas se pliegan con un clic', () => {
    render(<MindMapTree data={DATA} expanded />);
    const svg = screen.getByRole('img', { name: 'Mapa mental de NumPy' });
    // Una curva por rama más una por subtema: 3 + 5.
    expect(svg.querySelectorAll('path')).toHaveLength(8);
    expect(svg.querySelectorAll('path')[0].getAttribute('d')).toContain('C');

    const branch = screen.getByLabelText('Operaciones: plegar 3 subtemas');
    fireEvent.click(branch);
    expect(svg.querySelectorAll('path')).toHaveLength(5);
    expect(screen.getByLabelText('Operaciones: desplegar 3 subtemas')).toBeTruthy();
  });

  it('expandido: el texto largo de un subtema se parte en varias líneas (no se corta)', () => {
    const long: MindMapContent = { central: 'A', branches: [{ label: 'B', children: ['Un subtema con un texto bastante largo para una sola línea'] }] };
    render(<MindMapTree data={long} expanded />);
    const tspans = [...screen.getByRole('img', { name: 'Mapa mental de A' }).querySelectorAll('text')].pop()!.querySelectorAll('tspan');
    expect(tspans.length).toBeGreaterThan(1);
    expect([...tspans].map(t => t.textContent).join(' ')).toBe('Un subtema con un texto bastante largo para una sola línea');
  });
});
