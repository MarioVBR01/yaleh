/**
 * Cuestionario y tarjetas interactivos: una por vez, con teclado, puntaje y repaso de lo fallado.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '../context/AppContext';
import { initialState } from '../store/appStore';
import type { QuizQuestion } from '../ai/study-items';
import { Quiz } from './StudyPractice';

const QUESTIONS: QuizQuestion[] = [
  {
    question: '¿Qué guarda un arreglo de NumPy?',
    options: ['Un solo tipo de dato', 'Cualquier tipo', 'Solo texto', 'Solo enteros'],
    correctIndex: 0,
    explanation: 'Los arreglos son homogéneos.',
    hint: 'Pensá en por qué son más rápidos que una lista.',
  },
  {
    question: '¿Cómo se importa NumPy por convención?',
    options: ['import numpy', 'import numpy as np', 'from numpy import *', 'require numpy'],
    correctIndex: 1,
    explanation: 'La convención es "as np".',
  },
];

const inApp = (ui: React.ReactNode) => render(<AppProvider initial={{ ...initialState, phase: 'kiosk' }}>{ui}</AppProvider>);

describe('cuestionario interactivo', () => {
  it('una pregunta a la vez, con el avance, el puntaje parcial y las opciones con su letra', () => {
    inApp(<Quiz questions={QUESTIONS} />);
    expect(screen.getByText('Pregunta 1 de 2')).toBeTruthy();
    expect(screen.getByText('0 correctas')).toBeTruthy();
    // La segunda pregunta no se ve todavía.
    expect(screen.queryByText('¿Cómo se importa NumPy por convención?')).toBeNull();
    expect([...screen.getByTestId('quiz').querySelectorAll('button span.font-mono')].map(s => s.textContent)).toEqual(['A', 'B', 'C', 'D']);

    fireEvent.click(screen.getByText('Un solo tipo de dato'));
    expect(screen.getByText('1 correcta')).toBeTruthy();
    expect(screen.getByText('Los arreglos son homogéneos.')).toBeTruthy();
    fireEvent.click(screen.getByText('Siguiente →'));
    expect(screen.getByText('Pregunta 2 de 2')).toBeTruthy();
  });

  it('al responder, la correcta queda en verde y la elegida en rojo', () => {
    inApp(<Quiz questions={QUESTIONS} />);
    fireEvent.click(screen.getByText('Solo texto'));
    expect(screen.getByText('Un solo tipo de dato').closest('button')!.className).toContain('border-success');
    expect(screen.getByText('Solo texto').closest('button')!.className).toContain('border-danger');
    // Ya no se puede cambiar la respuesta.
    expect((screen.getByText('Cualquier tipo').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('el teclado elige con 1-4 o A-D y pasa con Enter', () => {
    inApp(<Quiz questions={QUESTIONS} />);
    fireEvent.keyDown(document.body, { key: '1' });
    expect(screen.getByText('1 correcta')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(screen.getByText('Pregunta 2 de 2')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'b' });
    expect(screen.getByText('2 correctas')).toBeTruthy();
  });

  it('el teclado no actúa con el foco en un campo de texto', () => {
    inApp(
      <>
        <textarea placeholder="nota" />
        <Quiz questions={QUESTIONS} />
      </>
    );
    fireEvent.keyDown(screen.getByPlaceholderText('nota'), { key: '1' });
    expect(screen.getByText('0 correctas')).toBeTruthy();
  });

  it('la pista se muestra a pedido y solo si la pregunta la trae (la IA Local no da pistas)', () => {
    inApp(<Quiz questions={QUESTIONS} />);
    expect(screen.queryByText(QUESTIONS[0].hint!)).toBeNull();
    fireEvent.click(screen.getByText('Pista'));
    expect(screen.getByText(QUESTIONS[0].hint!)).toBeTruthy();
    // Al responder, la pista ya no tiene sentido.
    fireEvent.click(screen.getByText('Un solo tipo de dato'));
    expect(screen.queryByText('Pista')).toBeNull();
    fireEvent.click(screen.getByText('Siguiente →'));
    // La segunda no tiene pista: el botón no aparece.
    expect(screen.queryByText('Pista')).toBeNull();
  });

  it('al final: el puntaje, las falladas con su respuesta correcta y los dos botones', () => {
    inApp(<Quiz questions={QUESTIONS} />);
    fireEvent.click(screen.getByText('Un solo tipo de dato')); // bien
    fireEvent.click(screen.getByText('Siguiente →'));
    fireEvent.click(screen.getByText('import numpy')); // mal
    fireEvent.click(screen.getByText('Ver el resultado'));

    expect(screen.getByText('1 de 2 correctas (50 %)')).toBeTruthy();
    expect(screen.getByText('Para repasar')).toBeTruthy();
    expect(screen.getByText('¿Cómo se importa NumPy por convención?')).toBeTruthy();
    expect(screen.getByText('import numpy as np')).toBeTruthy();

    fireEvent.click(screen.getByText('Repasar las falladas'));
    // Otra vuelta, solo con la que falló.
    expect(screen.getByText('Pregunta 1 de 1')).toBeTruthy();
    expect(screen.getByText('0 correctas')).toBeTruthy();
    fireEvent.click(screen.getByText('import numpy as np'));
    fireEvent.click(screen.getByText('Ver el resultado'));
    expect(screen.getByText('1 de 1 correctas (100 %)')).toBeTruthy();
    expect(screen.queryByText('Para repasar')).toBeNull();
    expect(screen.queryByText('Repasar las falladas')).toBeNull();

    fireEvent.click(screen.getByText('Volver a empezar'));
    expect(screen.getByText('Pregunta 1 de 2')).toBeTruthy();
  });
});
