/**
 * @file Markdown.tsx
 * @description Muestra texto de la IA como markdown, sin HTML crudo (react-markdown
 * no interpreta HTML) y con los enlaces desactivados (brief, sección 5.4).
 * `reading`: tipografía de lectura para el informe en el visor de Estudio (títulos y
 * espaciado más grandes); sin eso, el tamaño compacto del chat.
 */

import ReactMarkdown, { type Components } from 'react-markdown';

const components: Components = {
  // Los enlaces de las respuestas quedan bloqueados en v1: se muestra solo el texto.
  a: ({ children }) => <span className="text-accent-soft">{children}</span>,
  img: () => null,
  h1: ({ children }) => <h3 className="text-ink font-bold text-base mt-3 mb-1">{children}</h3>,
  h2: ({ children }) => <h3 className="text-ink font-bold text-sm mt-3 mb-1">{children}</h3>,
  h3: ({ children }) => <h4 className="text-ink font-semibold text-sm mt-2 mb-1">{children}</h4>,
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 mb-2 space-y-0.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mb-2 space-y-0.5">{children}</ol>,
  strong: ({ children }) => <strong className="text-ink font-semibold">{children}</strong>,
  code: ({ children }) => <code className="px-1 rounded bg-canvas text-accent-soft text-xs">{children}</code>,
  pre: ({ children }) => <pre className="p-2 rounded-lg bg-canvas overflow-x-auto text-xs mb-2">{children}</pre>,
};

/** Informe en el visor: títulos y espaciado de lectura. */
const readingComponents: Components = {
  ...components,
  h1: ({ children }) => <h3 className="font-display text-ink font-bold text-xl mt-6 mb-2 first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="font-display text-ink font-bold text-lg mt-6 mb-2 first:mt-0">{children}</h3>,
  h3: ({ children }) => <h4 className="text-ink font-semibold text-[15px] mt-4 mb-1.5">{children}</h4>,
  p: ({ children }) => <p className="mb-3.5 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-6 mb-3.5 space-y-1.5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-6 mb-3.5 space-y-1.5">{children}</ol>,
};

export default function Markdown({ text, reading = false }: { text: string; reading?: boolean }) {
  return (
    <div className={`text-ink-soft break-words ${reading ? 'text-[15px] leading-[1.75]' : 'text-sm leading-relaxed'}`}>
      <ReactMarkdown components={reading ? readingComponents : components} skipHtml>
        {text}
      </ReactMarkdown>
    </div>
  );
}
