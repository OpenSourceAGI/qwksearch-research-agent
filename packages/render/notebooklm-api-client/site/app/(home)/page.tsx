import { BookOpen, LogIn, Notebook, Rocket } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import {
  ADMIN_URL,
  DEMO_URL,
  GITHUB_URL,
  HELP_DOCS_URL,
  NPM_URL,
} from '@/lib/fumadocs/customize-docs';
import { cn } from '@/lib/utils';
import { GithubIcon } from '@/components/ui/github-icon';

export default function Home() {
  return (
    <main className="container mx-auto max-w-3xl px-4 py-16 md:py-24">
      <a
        href={NPM_URL}
        className="mb-4 inline-block rounded-full border border-fd-border px-3 py-1 font-mono text-xs text-fd-muted-foreground"
      >
        npm i notebooklm-api-client
      </a>
      <h1 className="mb-4 flex items-center gap-3 text-4xl font-bold tracking-tight md:text-5xl">
        <Notebook className="size-10 text-fd-primary" />
        NotebookLM API
      </h1>
      <p className="mb-8 max-w-xl text-lg text-fd-muted-foreground">
        Cloudflare Worker + on-demand Python container for Google NotebookLM. Login with Browser
        Rendering, then list / create / ask / summarize.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/docs" className={cn(buttonVariants({ size: 'lg' }))}>
          <BookOpen className="h-4 w-4" />
          Docs
        </Link>
        <Link href="/docs/admin-login" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
          <LogIn className="h-4 w-4" />
          Admin login guide
        </Link>
        <a href={ADMIN_URL} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
          <Rocket className="h-4 w-4" />
          Live admin
        </a>
        <a href={GITHUB_URL} className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }))}>
          <GithubIcon className="h-4 w-4" />
          GitHub
        </a>
      </div>
      <p className="mt-10 text-sm text-fd-muted-foreground">
        Demo Worker: <a href={DEMO_URL}>{DEMO_URL}</a>
        <br />
        Also mirrored in QwkSearch Help Docs: <a href={HELP_DOCS_URL}>{HELP_DOCS_URL}</a>
      </p>
    </main>
  );
}
