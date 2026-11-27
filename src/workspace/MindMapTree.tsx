/**
 * @file MindMapTree.tsx
 * @description Mapa mental como diagrama (los mismos datos de MindMapContent, así que también
 * sirve con IA Local). En el visor expandido es un árbol horizontal: el tema central a la
 * izquierda, las ramas a su derecha y los subtemas al final, unidos por líneas curvas (SVG).
 * En la columna angosta es un árbol vertical con sangría y líneas guía, para no cortar los
 * subtemas. Un clic en una rama la pliega o la despliega.
 */

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { MindMapContent } from '../ai/study-items';

// ─── Medidas del diagrama (coordenadas del viewBox) ──────────────────────────

const CENTRAL_W = 190;
const BRANCH_W = 210;
const CHILD_W = 230;
const COLUMN_GAP = 56;
const LINE_H = 17;
const PADDING_Y = 11;
const CHILD_GAP = 8;
const BLOCK_GAP = 18;
const WIDTH = CENTRAL_W + BRANCH_W + CHILD_W + COLUMN_GAP * 2;

const CENTRAL_X = 0;
const BRANCH_X = CENTRAL_W + COLUMN_GAP;
const CHILD_X = BRANCH_X + BRANCH_W + COLUMN_GAP;

/** Parte el texto en líneas de como máximo `max` caracteres, sin medir la fuente. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line.length === 0) line = word;
    else if (`${line} ${word}`.length <= max) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [text];
}

const boxHeight = (lines: number) => lines * LINE_H + PADDING_Y * 2;

interface Node {
  label: string;
  lines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

interface BranchLayout extends Node {
  index: number;
  children: Node[];
  collapsed: boolean;
  total: number;
}

/** Posiciones de todo el diagrama. Cada rama ocupa el alto de sus subtemas (o el suyo). */
export function layoutMindMap(data: MindMapContent, collapsed: Set<number>): { central: Node; branches: BranchLayout[]; height: number } {
  let cursor = 0;
  const branches = data.branches.map((branch, index) => {
    const isCollapsed = collapsed.has(index);
    const lines = wrapText(branch.label, 26);
    const own = boxHeight(lines.length);
    const children = isCollapsed
      ? []
      : branch.children.map(child => {
          const childLines = wrapText(child, 30);
          return { label: child, lines: childLines, x: CHILD_X, y: 0, w: CHILD_W, h: boxHeight(childLines.length) };
        });
    const childrenHeight = children.reduce((sum, child) => sum + child.h, 0) + Math.max(0, children.length - 1) * CHILD_GAP;
    const blockHeight = Math.max(own, childrenHeight);
    const top = cursor;

    let childCursor = top + (blockHeight - childrenHeight) / 2;
    children.forEach(child => {
      child.y = childCursor;
      childCursor += child.h + CHILD_GAP;
    });

    cursor += blockHeight + BLOCK_GAP;
    return {
      index,
      label: branch.label,
      lines,
      x: BRANCH_X,
      y: top + (blockHeight - own) / 2,
      w: BRANCH_W,
      h: own,
      children,
      collapsed: isCollapsed,
      total: branch.children.length,
    };
  });

  const height = Math.max(0, cursor - BLOCK_GAP);
  const centralLines = wrapText(data.central, 22);
  const centralH = boxHeight(centralLines.length);
  const central = { label: data.central, lines: centralLines, x: CENTRAL_X, y: (height - centralH) / 2, w: CENTRAL_W, h: centralH };
  return { central, branches, height };
}

/** Línea curva del borde derecho de un nodo al borde izquierdo del siguiente. */
function curve(from: Node, to: Node): string {
  const x1 = from.x + from.w;
  const y1 = from.y + from.h / 2;
  const x2 = to.x;
  const y2 = to.y + to.h / 2;
  const middle = x1 + (x2 - x1) / 2;
  return `M ${x1} ${y1} C ${middle} ${y1}, ${middle} ${y2}, ${x2} ${y2}`;
}

function NodeBox({ node, lines, style }: { node: Node; lines: string[]; style: { box: React.CSSProperties; text: string } }) {
  return (
    <>
      <rect x={node.x} y={node.y} width={node.w} height={node.h} rx={10} style={style.box} />
      <text x={node.x + 14} y={node.y + PADDING_Y + 12} className={style.text} fontSize={12.5} fill="currentColor">
        {lines.map((line, i) => (
          <tspan key={i} x={node.x + 14} dy={i === 0 ? 0 : LINE_H}>
            {line}
          </tspan>
        ))}
      </text>
    </>
  );
}

/** Árbol horizontal con líneas curvas, para el visor expandido. */
function HorizontalTree({ data, collapsed, toggle }: { data: MindMapContent; collapsed: Set<number>; toggle: (index: number) => void }) {
  const { central, branches, height } = layoutMindMap(data, collapsed);
  const centralStyle = {
    box: { fill: 'var(--color-accent)' },
    text: 'text-on-accent font-semibold',
  };
  const branchStyle = { box: { fill: 'var(--color-surface-raised)', stroke: 'var(--color-accent)', strokeWidth: 1.25 }, text: 'text-ink font-medium' };
  const childStyle = { box: { fill: 'var(--color-surface)', stroke: 'var(--color-line)', strokeWidth: 1 }, text: 'text-ink-soft' };

  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" style={{ maxHeight: '72vh' }} role="img" aria-label={`Mapa mental de ${data.central}`}>
      {branches.map(branch => (
        <g key={branch.index}>
          <path d={curve(central, branch)} fill="none" stroke="var(--color-line-strong)" strokeWidth={1.5} />
          {branch.children.map((child, i) => (
            <path key={i} d={curve(branch, child)} fill="none" stroke="var(--color-line)" strokeWidth={1.25} />
          ))}
        </g>
      ))}

      <NodeBox node={central} lines={central.lines} style={centralStyle} />

      {branches.map(branch => (
        <g
          key={branch.index}
          onClick={() => toggle(branch.index)}
          role="button"
          tabIndex={0}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggle(branch.index);
            }
          }}
          aria-label={`${branch.label}: ${branch.collapsed ? 'desplegar' : 'plegar'} ${branch.total} subtemas`}
          aria-expanded={!branch.collapsed}
          style={{ cursor: branch.total > 0 ? 'pointer' : 'default' }}
        >
          <NodeBox node={branch} lines={branch.lines} style={branchStyle} />
          {branch.total > 0 && (
            <text
              x={branch.x + branch.w - 13}
              y={branch.y + branch.h / 2 + 4}
              textAnchor="end"
              fontSize={11}
              className="text-ink-muted font-mono"
              fill="currentColor"
            >
              {branch.collapsed ? `+${branch.total}` : '−'}
            </text>
          )}
        </g>
      ))}

      {branches.flatMap(branch => branch.children.map((child, i) => <NodeBox key={`${branch.index}-${i}`} node={child} lines={child.lines} style={childStyle} />))}
    </svg>
  );
}

/** Árbol vertical con sangría y líneas guía, para la columna angosta. */
function VerticalTree({ data, collapsed, toggle }: { data: MindMapContent; collapsed: Set<number>; toggle: (index: number) => void }) {
  return (
    <div className="space-y-2">
      <div className="px-3.5 py-2 rounded-xl bg-accent text-on-accent text-sm font-semibold">{data.central}</div>
      <ul className="pl-3 ml-1 border-l border-line-strong space-y-1.5">
        {data.branches.map((branch, index) => {
          const isCollapsed = collapsed.has(index);
          return (
            <li key={branch.label}>
              <button
                onClick={() => toggle(index)}
                aria-expanded={!isCollapsed}
                className="w-full flex items-center gap-1.5 px-3 py-2 rounded-xl border border-accent/40 bg-canvas text-left"
              >
                {branch.children.length > 0 &&
                  (isCollapsed ? (
                    <ChevronRight size={13} className="text-ink-subtle flex-shrink-0" />
                  ) : (
                    <ChevronDown size={13} className="text-ink-subtle flex-shrink-0" />
                  ))}
                <span className="flex-1 text-[13px] text-ink font-medium">{branch.label}</span>
                {branch.children.length > 0 && isCollapsed && (
                  <span className="text-[11px] text-ink-muted font-mono">+{branch.children.length}</span>
                )}
              </button>
              {!isCollapsed && branch.children.length > 0 && (
                <ul className="mt-1.5 ml-4 pl-3 border-l border-line space-y-1">
                  {branch.children.map(child => (
                    <li key={child} className="px-3 py-1.5 rounded-lg bg-surface-raised text-[12.5px] text-ink-soft break-words">
                      {child}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function MindMapTree({ data, expanded = false }: { data: MindMapContent; expanded?: boolean }) {
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const toggle = (index: number) =>
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  return (
    <div data-testid="mindmap">
      {expanded ? (
        <HorizontalTree data={data} collapsed={collapsed} toggle={toggle} />
      ) : (
        <VerticalTree data={data} collapsed={collapsed} toggle={toggle} />
      )}
    </div>
  );
}
