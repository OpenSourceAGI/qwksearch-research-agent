import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { createElement, type ComponentProps, type ReactNode } from 'react';
import { createHeadingSlugger } from '@/lib/blog/toc';

function headingText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(headingText).join('');
  if (typeof node === 'object' && 'props' in node) {
    return headingText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  const slug = createHeadingSlugger();

  const heading = (tag: 'h2' | 'h3') =>
    function Heading({ id, children, ...props }: ComponentProps<'h2'>) {
      const anchor = id || slug(headingText(children));
      return createElement(tag, { ...props, id: anchor }, children);
    };

  return {
    ...defaultMdxComponents,
    h2: heading('h2'),
    h3: heading('h3'),
    ...components,
  };
}
