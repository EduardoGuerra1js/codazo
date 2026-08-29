import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { cn } from '../lib/cn'

/**
 * Markdown con fórmulas: los enunciados de OmegaUp usan $...$ y $$...$$, y la
 * retroalimentación del tutor llega en markdown.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('space-y-2 text-[13.5px] leading-relaxed text-tn-text-primary', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: (p) => <p className="mt-3 text-[15px] font-bold text-tn-primary" {...p} />,
          h2: (p) => <p className="mt-3 text-sm font-bold text-tn-primary" {...p} />,
          h3: (p) => <p className="mt-2 text-[13px] font-bold text-tn-cyan" {...p} />,
          strong: (p) => <strong className="font-bold text-tn-text-primary" {...p} />,
          em: (p) => <em className="text-tn-text-secondary" {...p} />,
          ul: (p) => <ul className="ml-4 list-disc space-y-1" {...p} />,
          ol: (p) => <ol className="ml-4 list-decimal space-y-1" {...p} />,
          a: (p) => <a className="text-tn-cyan underline hover:text-tn-primary" target="_blank" rel="noreferrer" {...p} />,
          hr: () => <hr className="my-3 border-tn-border/60" />,
          table: (p) => (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px]" {...p} />
            </div>
          ),
          th: (p) => <th className="border border-tn-border/60 bg-tn-surface px-2 py-1 text-left font-semibold" {...p} />,
          td: (p) => <td className="border border-tn-border/60 px-2 py-1" {...p} />,
          code: (p) => (
            <code
              className="rounded bg-tn-terminal px-1.5 py-0.5 text-[12px] text-tn-cyan"
              style={{ fontFamily: 'var(--font-mono)' }}
              {...p}
            />
          ),
          pre: (p) => (
            <pre
              className="overflow-x-auto rounded-md bg-tn-terminal p-3 text-[12px] text-tn-cyan"
              style={{ fontFamily: 'var(--font-mono)' }}
              {...p}
            />
          ),
          blockquote: (p) => (
            <blockquote className="border-l-2 border-tn-primary/60 pl-3 text-tn-text-secondary" {...p} />
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
