/**
 * @file StudyPractice.tsx
 * @description Resultados de Estudio con los que el estudiante practica: cuestionario y tarjetas.
 * Se ven en el visor de la columna Estudio y, más grandes, en el visor expandido.
 */

import { useState } from 'react';
import type { QuizQuestion } from '../ai/study-items';

export function Quiz({ questions, expanded = false }: { questions: QuizQuestion[]; expanded?: boolean }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const answered = Object.keys(answers).length;
  const correct = questions.filter((q, i) => answers[i] === q.correctIndex).length;
  return (
    <div className="space-y-3" data-testid="quiz">
      {questions.map((q, i) => (
        <div key={i} className={expanded ? 'text-[15px]' : 'text-sm'}>
          <p className="text-ink font-medium mb-1.5">
            {i + 1}. {q.question}
          </p>
          <div className="space-y-1">
            {q.options.map((option, j) => {
              const chosen = answers[i] === j;
              const reveal = answers[i] !== undefined;
              const style = !reveal
                ? 'border-line hover:border-line-strong'
                : j === q.correctIndex
                  ? 'border-success bg-success/10'
                  : chosen
                    ? 'border-danger bg-danger/10'
                    : 'border-line opacity-60';
              return (
                <button
                  key={j}
                  disabled={reveal}
                  onClick={() => setAnswers(prev => ({ ...prev, [i]: j }))}
                  className={`w-full text-left px-2 py-1.5 rounded-lg border text-ink-soft ${expanded ? 'text-sm' : 'text-xs'} ${style}`}
                >
                  {option}
                </button>
              );
            })}
          </div>
          {answers[i] !== undefined && q.explanation && <p className="mt-1 text-[11px] text-ink-muted">{q.explanation}</p>}
        </div>
      ))}
      {answered > 0 && (
        <p className="text-xs text-ink-muted">
          Puntaje: {correct} de {answered} respondidas ({questions.length} preguntas)
        </p>
      )}
    </div>
  );
}

export function Flashcards({ cards, expanded = false }: { cards: { front: string; back: string }[]; expanded?: boolean }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const go = (delta: number) => {
    setFlipped(false);
    setIndex(i => (i + delta + cards.length) % cards.length);
  };
  return (
    <div data-testid="flashcards">
      <button
        onClick={() => setFlipped(f => !f)}
        className={`w-full p-4 rounded-xl bg-canvas border border-line text-ink text-center ${expanded ? 'min-h-52 text-base' : 'min-h-28 text-sm'}`}
        title="Voltear tarjeta"
      >
        <span className="block text-[10px] text-ink-subtle mb-1">{flipped ? 'Respuesta' : 'Pregunta'} · clic para voltear</span>
        {flipped ? card.back : card.front}
      </button>
      <div className="flex items-center justify-between mt-2 text-xs text-ink-muted">
        <button onClick={() => go(-1)} className="px-2 py-1 hover:text-ink">
          ← Anterior
        </button>
        <span>
          {index + 1} / {cards.length}
        </span>
        <button onClick={() => go(1)} className="px-2 py-1 hover:text-ink">
          Siguiente →
        </button>
      </div>
    </div>
  );
}
