"use client";

/**
 * Listing shell: fixed left sidebar (`w-62`), breadcrumb header, content pane.
 * Pattern cues from Untitled UI docs/blog index — Qwk branding only.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { config } from "@/lib/config/site";

export type BlogCrumb = { label: string; href?: string };

export function BlogShell({
  children,
  crumbs,
  title,
  tags = [],
  activeTag,
}: {
  children: ReactNode;
  crumbs: BlogCrumb[];
  title?: string;
  tags?: string[];
  activeTag?: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="blog-shell min-h-screen bg-background text-foreground">
      <div className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-background px-4 lg:hidden">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary"
        >
          <MenuIcon />
        </button>
        <Link href="/blog" className="text-sm font-semibold tracking-tight">
          {config.appName} Blog
        </Link>
      </div>

      {open ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      {/* Untitled-style `w-62` (15.5rem) fixed aside */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-62 flex-col border-r border-border bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setOpen(false)}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              Q
            </span>
            <span className="text-sm font-semibold tracking-tight">{config.appName}</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Blog
          </p>
          <ul className="space-y-0.5">
            <li>
              <Link
                href="/blog"
                onClick={() => setOpen(false)}
                className={`flex items-center rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  pathname === "/blog" && !activeTag
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground"
                }`}
              >
                All posts
              </Link>
            </li>
            <li>
              <Link
                href="/blog?tag=paper"
                onClick={() => setOpen(false)}
                className={`flex items-center rounded-lg px-2.5 py-2 text-sm transition-colors ${
                  activeTag === "paper"
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground"
                }`}
              >
                Paper releases
              </Link>
            </li>
            <li>
              <Link
                href="/features"
                onClick={() => setOpen(false)}
                className="flex items-center rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground"
              >
                Product
              </Link>
            </li>
            <li>
              <Link
                href="/docs"
                onClick={() => setOpen(false)}
                className="flex items-center rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground"
              >
                Docs
              </Link>
            </li>
          </ul>

          {tags.length > 0 ? (
            <>
              <p className="mb-2 mt-6 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Topics
              </p>
              <ul className="space-y-0.5">
                {tags.map((tag) => (
                  <li key={tag}>
                    <Link
                      href={`/blog?tag=${encodeURIComponent(tag)}`}
                      onClick={() => setOpen(false)}
                      className={`flex items-center rounded-lg px-2.5 py-2 text-sm transition-colors ${
                        activeTag === tag
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground"
                      }`}
                    >
                      {tag}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </nav>

        <div className="border-t border-sidebar-border px-4 py-4">
          <p className="text-xs text-muted-foreground">
            Research notes, product updates, and how we build {config.appName}.
          </p>
        </div>
      </aside>

      <div className="lg:pl-62">
        <header className="sticky top-0 z-30 hidden h-16 items-center border-b border-border bg-background/90 px-8 backdrop-blur lg:flex">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <span key={`${crumb.label}-${i}`} className="flex items-center gap-1.5">
                  {i > 0 ? (
                    <span className="text-muted-foreground/60" aria-hidden>
                      /
                    </span>
                  ) : null}
                  {crumb.href && !last ? (
                    <Link
                      href={crumb.href}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={last ? "font-medium text-foreground" : "text-muted-foreground"}
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
          {title ? (
            <span className="ml-auto truncate text-sm text-muted-foreground">{title}</span>
          ) : null}
        </header>

        <main className="px-4 py-8 sm:px-8 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M3 5h12M3 9h12M3 13h12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
