/**
 * @file StudyPractice.tsx
 * @description Resultados de Estudio con los que el estudiante practica: cuestionario y tarjetas.
 * Una pregunta (o una tarjeta) a la vez, con teclado, puntaje y repaso de lo que falló.
 * Se ven en el visor de la columna Estudio y, más grandes, en el visor expandido.
 */

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Lightbulb, RotateCcw, Shuffle, X } from 'lucide-react';
import type { QuizQuestion } from '../ai/study-items';
import { useStudyKeys } from './studio-viewer';

const LETTERS = 'ABCD';

/** Si el estudiante dijo que la sabía o que no. */
type Mark = 'known' | 'unknown';

const NAV = 'w-8 h-8 flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-raised flex-shrink-0';

/** Orden al azar (Fisher-Yates), para el botón "Mezclar". */
function shuffled(indices: number[]): number[] {
  const list = [...indices];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Botón de las acciones: "Siguiente", "Repasar las falladas", "Volver a empezar". */
const ACTION =
  'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[13px] font-medium bg-accent text-on-accent hover:opacity-90';
const ACTION_SOFT =
  'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[13px] border border-line text-ink-soft hover:text-ink hover:border-line-strong';

function Progress({ value }: { value: number }) {
  return (
    <div className="h-1.5 rounded-full bg-surface-raised overflow-hidden" role="presentation">
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

/** Mensaje de cierre según cómo le fue. */
function resultMessage(ratio: number): string {
  if (ratio === 1) return '¡Perfecto! Te quedó claro.';
  if (ratio >= 0.7) return 'Bien. Repasa lo que falló y queda cerrado.';
  if (ratio >= 0.4) return 'Vas por la mitad: repasa las que fallaste y vuelve a intentar.';
  return 'Conviene volver a las fuentes antes de intentar de nuevo.';
}

export function Quiz({ questions, expanded = false }: { questions: QuizQuestion[]; expanded?: boolean }) {
  /** Preguntas de esta vuelta (al repasar, solo las falladas). */
  const [round, setRound] = useState(() => questions.map((_, i) => i));
  const [position, setPosition] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [hintOpen, setHintOpen] = useState(false);
  const [done, setDone] = useState(false);

  const current = questions[round[Math.min(position, round.length - 1)]];
  const chosen = answers[round[position]];
  const revealed = chosen !== undefined;
  const correctSoFar = round.filter(i => answers[i] === questions[i].correctIndex).length;
  const failed = round.filter(i => answers[i] !== undefined && answers[i] !== questions[i].correctIndex);

  const answer = (option: number) => {
    if (revealed) return;
    setAnswers(prev => ({ ...prev, [round[position]]: option }));
  };

  const next = () => {
    setHintOpen(false);
    if (position + 1 >= round.length) setDone(true);
    else setPosition(position + 1);
  };

  const restart = (indices: number[]) => {
    setRound(indices);
    setPosition(0);
    setAnswers(prev => {
      const kept = { ...prev };
      indices.forEach(i => delete kept[i]);
      return kept;
    });
    setHintOpen(false);
    setDone(false);
  };

  useStudyKeys(event => {
    if (done) return;
    if (event.key === 'Enter' && revealed) {
      event.preventDefault();
      next();
      return;
    }
    const byNumber = Number(event.key) - 1;
    const byLetter = LETTERS.indexOf(event.key.toUpperCase());
    const option = byNumber >= 0 && byNumber < current.options.length ? byNumber : byLetter;
    if (option < 0 || option >= current.options.length) return;
    event.preventDefault();
    answer(option);
  });

  const big = expanded ? 'text-[19px]' : 'text-[15px]';

  if (done) {
    const ratio = correctSoFar / round.length;
    return (
      <div className="space-y-4" data-testid="quiz">
        <div className="rounded-2xl bg-surface-raised p-5 text-center">
          <p className={`font-display font-bold text-ink ${expanded ? 'text-3xl' : 'text-2xl'}`}>
            {correctSoFar} de {round.length} correctas ({Math.round(ratio * 100)} %)
          </p>
          <p className="text-[13px] text-ink-muted mt-1.5">{resultMessage(ratio)}</p>
        </div>

        {failed.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] tracking-[0.08em] uppercase text-ink-muted">Para repasar</p>
            {failed.map(i => (
              <div key={i} className="rounded-xl border border-line p-3">
                <p className="text-[13.5px] text-ink font-medium">{questions[i].question}</p>
                <p className="text-[12.5px] text-success mt-1.5 flex items-start gap-1.5">
                  <Check size={14} className="flex-shrink-0 mt-0.5" /> {questions[i].options[questions[i].correctIndex]}
                </p>
                {questions[i].explanation && <p className="text-[12px] text-ink-muted mt-1">{questions[i].explanation}</p>}
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2 justify-center">
          {failed.length > 0 && (
            <button onClick={() => restart(failed)} className={ACTION}>
              Repasar las falladas
            </button>
          )}
          <button onClick={() => restart(questions.map((_, i) => i))} className={ACTION_SOFT}>
            <RotateCcw size={14} /> Volver a empezar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5" data-testid="quiz">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[12.5px] text-ink-muted font-mono">
            Pregunta {position + 1} de {round.length}
          </p>
          <p className="text-[12.5px] text-ink-muted">
            {correctSoFar} {correctSoFar === 1 ? 'correcta' : 'correctas'}
          </p>
        </div>
        <Progress value={(position + (revealed ? 1 : 0)) / round.length} />
      </div>

      <p className={`text-ink font-medium leading-snug ${big}`}>{current.question}</p>

      {current.hint && !revealed && (
        <div>
          <button onClick={() => setHintOpen(o => !o)} aria-expanded={hintOpen} className={ACTION_SOFT}>
            <Lightbulb size={14} className="text-accent-soft" /> Pista
          </button>
          {hintOpen && <p className="mt-2 text-[13px] text-ink-soft bg-surface-raised rounded-xl px-3.5 py-2.5">{current.hint}</p>}
        </div>
      )}

      <div className="space-y-2">
        {current.options.map((option, j) => {
          const style = !revealed
            ? 'border-line hover:border-accent'
            : j === current.correctIndex
              ? 'border-success bg-success/10'
              : j === chosen
                ? 'border-danger bg-danger/10'
                : 'border-line opacity-55';
          return (
            <button
              key={j}
              disabled={revealed}
              onClick={() => answer(j)}
              className={`w-full flex items-start gap-3 text-left px-3.5 py-3 rounded-xl border text-ink-soft ${expanded ? 'text-[15px]' : 'text-[13.5px]'} ${style}`}
            >
              <span className="font-mono text-[12px] font-bold text-ink-muted w-4 flex-shrink-0 pt-0.5">{LETTERS[j]}</span>
              <span className="flex-1">{option}</span>
              {revealed && j === current.correctIndex && <Check size={16} className="text-success flex-shrink-0" />}
              {revealed && j === chosen && j !== current.correctIndex && <X size={16} className="text-danger flex-shrink-0" />}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div className="space-y-3">
          {current.explanation && <p className="text-[13px] text-ink-muted leading-relaxed">{current.explanation}</p>}
          <div className="flex justify-end">
            <button onClick={next} className={ACTION}>
              {position + 1 >= round.length ? 'Ver el resultado' : 'Siguiente →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Flashcards({ cards, expanded = false }: { cards: { front: string; back: string }[]; expanded?: boolean }) {
  /** Tarjetas de esta vuelta y en qué orden (al mezclar cambia el orden). */
  const [round, setRound] = useState(() => cards.map((_, i) => i));
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [done, setDone] = useState(false);
  const cardRef = useRef<HTMLButtonElement>(null);

  const card = cards[round[Math.min(position, round.length - 1)]];
  const marked = round.filter(i => marks[i] !== undefined);
  const known = round.filter(i => marks[i] === 'known');
  const unknown = round.filter(i => marks[i] === 'unknown');

  const move = (delta: number) => {
    setFlipped(false);
    setPosition(p => (p + delta + round.length) % round.length);
  };

  const mark = (value: Mark) => {
    setMarks(prev => ({ ...prev, [round[position]]: value }));
    setFlipped(false);
    if (position + 1 >= round.length) setDone(true);
    else setPosition(position + 1);
  };

  const restart = (indices: number[], shuffle = false) => {
    setRound(shuffle ? shuffled(indices) : indices);
    setPosition(0);
    setFlipped(false);
    setMarks({});
    setDone(false);
  };

  useStudyKeys(event => {
    if (done) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    // Con el foco en la tarjeta, Espacio y Enter ya la activan: no hay que voltearla dos veces.
    if ((event.key === ' ' || event.key === 'Enter') && event.target !== cardRef.current) {
      event.preventDefault();
      setFlipped(f => !f);
    }
  });

  if (done) {
    return (
      <div className="space-y-4" data-testid="flashcards">
        <div className="rounded-2xl bg-surface-raised p-5 text-center">
          <p className={`font-display font-bold text-ink ${expanded ? 'text-3xl' : 'text-2xl'}`}>
            Sabías {known.length} de {round.length}
          </p>
          <p className="text-[13px] text-ink-muted mt-1.5">{resultMessage(known.length / round.length)}</p>
        </div>
        <div className="flex flex-wrap gap-2 justify-center">
          {unknown.length > 0 && (
            <button onClick={() => restart(unknown)} className={ACTION}>
              Repasar las {unknown.length} que no sabías
            </button>
          )}
          <button onClick={() => restart(cards.map((_, i) => i))} className={ACTION_SOFT}>
            <RotateCcw size={14} /> Volver a empezar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="flashcards">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-[12.5px] text-ink-muted">
          <span className="font-mono">
            {position + 1} / {round.length}
          </span>
          <span className="flex items-center gap-2" data-testid="flashcards-score">
            <span className="text-danger">✗ {unknown.length}</span>
            <span className="text-ink-subtle">·</span>
            <span className="text-success">✓ {known.length}</span>
          </span>
        </div>
        <Progress value={marked.length / round.length} />
      </div>

      <button
        ref={cardRef}
        onClick={() => setFlipped(f => !f)}
        aria-pressed={flipped}
        aria-label={flipped ? 'Respuesta: clic para ver la pregunta' : 'Pregunta: clic para ver la respuesta'}
        className="block w-full text-left"
        style={{ perspective: 1200 }}
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          style={{ position: 'relative', transformStyle: 'preserve-3d', aspectRatio: '3 / 2', width: '100%' }}
        >
          <CardFace label="Pregunta" text={card.front} expanded={expanded} />
          <CardFace label="Respuesta" text={card.back} expanded={expanded} back />
        </motion.div>
      </button>

      <div className="flex items-center justify-between gap-2">
        <button onClick={() => move(-1)} aria-label="Tarjeta anterior" className={NAV}>
          <ChevronLeft size={16} />
        </button>
        {flipped ? (
          <div className="flex gap-2">
            <button onClick={() => mark('unknown')} className={`${ACTION_SOFT} text-danger border-danger/50 hover:border-danger`}>
              <X size={14} /> No la sé
            </button>
            <button onClick={() => mark('known')} className={`${ACTION_SOFT} text-success border-success/50 hover:border-success`}>
              <Check size={14} /> La sé
            </button>
          </div>
        ) : (
          <p className="text-[12px] text-ink-subtle">Clic o Espacio para voltear</p>
        )}
        <button onClick={() => move(1)} aria-label="Tarjeta siguiente" className={NAV}>
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="flex justify-center gap-2">
        <button onClick={() => restart(round, true)} className={ACTION_SOFT}>
          <Shuffle size={14} /> Mezclar
        </button>
        <button onClick={() => restart(cards.map((_, i) => i))} className={ACTION_SOFT}>
          <RotateCcw size={14} /> Reiniciar
        </button>
      </div>
    </div>
  );
}

/** Una cara de la tarjeta. La de atrás va girada y oculta hasta que la tarjeta se voltea. */
function CardFace({ label, text, expanded, back = false }: { label: string; text: string; expanded: boolean; back?: boolean }) {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-canvas px-5 py-4 text-center"
      style={{ backfaceVisibility: 'hidden', transform: back ? 'rotateY(180deg)' : undefined }}
    >
      <span className="text-[10px] tracking-[0.1em] uppercase text-ink-subtle">{label}</span>
      <span className={`text-ink leading-snug ${expanded ? 'text-xl' : 'text-[15px]'}`}>{text}</span>
    </div>
  );
}
