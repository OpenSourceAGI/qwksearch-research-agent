'use client';

import { Link2Icon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/cn';

/** Copies the current post URL. */
export function BlogCopyLink({
  path,
  className,
}: {
  /** Path such as `/blog/cite-once-write-everywhere`. */
  path: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    const url = new URL(path, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const field = document.createElement('textarea');
      field.value = url;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      document.body.appendChild(field);
      field.select();
      document.execCommand('copy');
      field.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-md border border-fd-border bg-fd-secondary px-3 font-mono text-xs tracking-wide text-fd-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground',
        className,
      )}
    >
      <Link2Icon className="size-3.5" />
      {copied ? 'Copied' : 'Copy Link'}
    </button>
  );
}
