// Rendu Markdown léger pour le contenu utilisateur (règles, descriptions).
//
// Utilise react-markdown avec remark-gfm pour supporter :
//   - **gras**, *italique*
//   - listes (- item) et listes ordonnées (1. item)
//   - liens [texte](url) + auto-link sur les URL nues
//   - titres (# ## ###)
//   - citations (>) et `code inline`
//   - tables, strikethrough (~~texte~~)
//
// Les composants HTML rendus sont stylés via classes Tailwind pour rester
// cohérents avec le design du reste de l'app.
//
// Sécurité : react-markdown échappe tout par défaut. Les balises HTML
// brutes dans le texte sont rendues comme du texte (pas exécutées) —
// pas besoin de DOMPurify.

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  value: string;
};

export function MarkdownContent({ value }: Props) {
  return (
    <div className="text-sm leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Titres
          h1: ({ children }) => (
            <h1 className="mt-4 mb-2 font-sans text-lg font-semibold normal-case font-stretch-normal first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-4 mb-2 text-base font-semibold first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-3 mb-1.5 text-sm font-semibold first:mt-0">
              {children}
            </h3>
          ),
          // Paragraphe — espacement régulier sauf le premier
          p: ({ children }) => (
            <p className="mb-3 last:mb-0">{children}</p>
          ),
          // Listes
          ul: ({ children }) => (
            <ul className="mb-3 ml-5 list-disc space-y-1 last:mb-0">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3 ml-5 list-decimal space-y-1 last:mb-0">
              {children}
            </ol>
          ),
          // Inline
          strong: ({ children }) => (
            <strong className="font-semibold">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-mustard-700 underline underline-offset-2 hover:text-mustard-600 dark:text-mustard-400"
            >
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
              {children}
            </code>
          ),
          // Blocs
          blockquote: ({ children }) => (
            <blockquote className="my-3 border-l-4 border-muted pl-3 italic text-muted-foreground">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-4 border-muted" />,
          // Tables (rare mais GFM supporte)
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b bg-muted/50 px-3 py-2 text-left font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b px-3 py-2">{children}</td>
          ),
        }}
      >
        {value}
      </ReactMarkdown>
    </div>
  );
}
