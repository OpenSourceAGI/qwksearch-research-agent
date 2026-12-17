"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

/** Prose for paper releases — supports Human/Machine heading prefixes via CSS. */
export function PaperMarkdown({ content }: { content: string }) {
  const components: Components = {
    h2: ({ children }) => (
      <h2 className="mb-3 mt-10 font-[family-name:var(--paper-display)] text-2xl font-semibold tracking-tight text-foreground sm:text-[1.65rem]">
        <span className="hidden font-mono text-[0.7em] text-[var(--paper-tertiary)] machine:inline">
          ##{" "}
        </span>
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3 className="mb-2 mt-8 text-lg font-semibold tracking-tight text-foreground">
        <span className="hidden font-mono text-[0.75em] text-[var(--paper-tertiary)] machine:inline">
          ###{" "}
        </span>
        {children}
      </h3>
    ),
    a: ({ href, children }) => (
      <>
        <a
          href={href}
          className="text-primary underline underline-offset-2 machine:hidden"
        >
          {children}
        </a>
        <span className="hidden font-mono text-[0.95em] machine:inline">
          [{children}]({href})
        </span>
      </>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-6 rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] px-5 py-4 text-[0.95rem] leading-relaxed text-muted-foreground">
        <span className="mb-2 hidden font-mono text-xs text-[var(--paper-tertiary)] machine:block">
          ### Notes
        </span>
        {children}
      </blockquote>
    ),
    img: ({ src, alt }) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={typeof src === "string" ? src : undefined}
        alt={alt ?? ""}
        className="my-8 w-full border border-[var(--paper-stroke)] machine:hidden"
      />
    ),
    code: ({ className, children, ...props }) => {
      const isBlock = Boolean(className?.includes("language-"));
      if (!isBlock) {
        return (
          <code
            className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[0.9em]"
            {...props}
          >
            {children}
          </code>
        );
      }
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    },
    pre: ({ children }) => (
      <pre className="my-6 overflow-x-auto rounded-lg border border-[var(--paper-stroke)] bg-[var(--paper-muted)] p-4 font-mono text-[13px] leading-relaxed">
        {children}
      </pre>
    ),
  };

  return (
    <div className="prose-article max-w-none text-foreground [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4 [&_p]:leading-7 [&_p]:text-foreground/90 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
