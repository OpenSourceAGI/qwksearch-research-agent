"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ChevronUp,
  ChevronDown,
  House,
  Search,
  TextSelect,
  Scale,
  MousePointerClick,
  Radar,
  MessagesSquare,
  KeyRound,
  Settings,
  PanelLeft,
  Activity,
} from "lucide-react";
import { config } from "@/lib/config/site";
import { cn } from "@/lib/utils";
import "./playground.css";

type NavItem = {
  label: string;
  href?: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  comingSoon?: boolean;
};

const playgroundNav: Omit<NavItem, "active">[] = [
  { label: "Search", href: "/play/search", icon: <Search className="size-4" /> },
  { label: "Extract", href: "/play/extract", icon: <TextSelect className="size-4" /> },
  {
    label: "Decisions",
    icon: <Scale className="size-4" />,
    disabled: true,
    comingSoon: true,
  },
  {
    label: "Task",
    icon: <MousePointerClick className="size-4" />,
    disabled: true,
    comingSoon: true,
  },
  {
    label: "Monitor",
    icon: <Radar className="size-4" />,
    disabled: true,
    comingSoon: true,
  },
  {
    label: "Responses",
    icon: <MessagesSquare className="size-4" />,
    disabled: true,
    comingSoon: true,
  },
];

const configureNav: NavItem[] = [
  {
    label: "API keys",
    href: "/settings/account",
    icon: <KeyRound className="size-4" />,
  },
  {
    label: "Search settings",
    href: "/settings/search",
    icon: <Settings className="size-4" />,
  },
];

function NavButton({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate?: () => void;
}) {
  const className = cn(
    "flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[13px] transition-colors",
    item.active
      ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
    item.disabled && "cursor-not-allowed opacity-45 hover:bg-transparent",
  );

  const content = (
    <>
      <span className="text-muted-foreground">{item.icon}</span>
      <span className="flex-1 text-left">{item.label}</span>
      {item.comingSoon ? (
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground/70">
          Soon
        </span>
      ) : null}
    </>
  );

  if (item.disabled || !item.href) {
    return (
      <button type="button" disabled className={className} aria-disabled>
        {content}
      </button>
    );
  }

  return (
    <Link href={item.href} onClick={onNavigate} className={className}>
      {content}
    </Link>
  );
}

export function PlayShell({
  children,
  title = "Search",
  docsHref = "/docs",
}: {
  children: ReactNode;
  title?: string;
  docsHref?: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const playgroundItems: NavItem[] = playgroundNav.map((item) => ({
    ...item,
    active: Boolean(item.href && pathname.startsWith(item.href)),
  }));

  return (
    <div className="qwk-play qwk-play-sidebar flex min-h-dvh bg-sidebar text-foreground">
      {/* Mobile header */}
      <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-sidebar-border bg-sidebar px-3 lg:hidden">
        <button
          type="button"
          aria-label="Toggle sidebar"
          onClick={() => setOpen(true)}
          className="inline-flex size-8 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-sidebar-accent"
        >
          <PanelLeft className="size-4" />
        </button>
        <span className="text-sm font-semibold">{title}</span>
      </div>

      {open ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside
        data-sidebar="sidebar"
        data-variant="floating"
        data-side="left"
        className={cn(
          "fixed inset-y-1 left-1 z-50 flex w-[var(--sidebar-width)] flex-col rounded-[16px] border border-sidebar-border bg-sidebar p-1 shadow-sm transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-[110%] lg:translate-x-0",
        )}
      >
        <div className="flex items-center gap-2 rounded-[10px] px-2.5 py-2.5">
          <Link
            href="/"
            className="flex min-w-0 flex-1 items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setOpen(false)}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-sm font-bold text-primary-foreground">
              Q
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold leading-4 tracking-tight">
                {config.appName}
              </span>
              <span className="block text-[11px] capitalize text-muted-foreground">
                playground
              </span>
            </span>
          </Link>
          <span className="text-muted-foreground/60" aria-hidden>
            <ChevronUp className="size-3" />
            <ChevronDown className="size-3 -mt-1" />
          </span>
        </div>

        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-1 py-2">
          <div>
            <NavButton
              item={{
                label: "Home",
                href: "/",
                icon: <House className="size-4" />,
                active: false,
              }}
              onNavigate={() => setOpen(false)}
            />
          </div>

          <div>
            <p className="mb-1 px-2.5 text-[13px] font-medium leading-4 tracking-[0.15px] text-muted-foreground/70">
              Playground
            </p>
            <ul className="space-y-0.5">
              {playgroundItems.map((item) => (
                <li key={item.label}>
                  <NavButton item={item} onNavigate={() => setOpen(false)} />
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-1 px-2.5 text-[13px] font-medium leading-4 tracking-[0.15px] text-muted-foreground/70">
              Configure
            </p>
            <ul className="space-y-0.5">
              {configureNav.map((item) => (
                <li key={item.label}>
                  <NavButton item={item} onNavigate={() => setOpen(false)} />
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="mt-auto space-y-2 border-t border-sidebar-border p-2">
          <div className="flex items-center justify-between rounded-[4px] border border-sidebar-border bg-background/50 px-2.5 py-1.5">
            <div className="flex items-center gap-2">
              <Activity className="size-3.5 text-muted-foreground" />
              <span className="text-[12px] text-muted-foreground">API status</span>
            </div>
            <span className="font-mono text-[12px] text-foreground">Ready</span>
          </div>
          <div className="flex items-center gap-2 rounded-[6px] px-1.5 py-1">
            <span className="flex size-7 items-center justify-center rounded-full bg-sidebar-accent text-[11px] font-semibold">
              Q
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium leading-4">Guest</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Add a key in Settings
              </p>
            </div>
            <Link
              href="/settings/search"
              aria-label="Settings"
              className="inline-flex size-7 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-sidebar-accent"
              onClick={() => setOpen(false)}
            >
              <Settings className="size-4" />
            </Link>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col lg:pl-[calc(var(--sidebar-width)+0.75rem)]">
        <main className="flex flex-1 flex-col p-1 lg:pr-1 lg:pt-1 lg:pb-1">
          <div className="flex min-h-[calc(100dvh-0.5rem)] flex-1 flex-col overflow-hidden rounded-[16px] border border-border bg-background shadow-sm">
            <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--play-hairline)] px-4">
              <button
                type="button"
                aria-label="Toggle sidebar"
                onClick={() => setOpen((v) => !v)}
                className="hidden size-8 items-center justify-center rounded-[6px] text-muted-foreground hover:bg-muted lg:inline-flex"
              >
                <PanelLeft className="size-4" />
              </button>
              <Link
                href={pathname.startsWith("/play/extract") ? "/play/extract" : "/play/search"}
                className="text-sm font-semibold"
              >
                {title}
              </Link>
              <div className="ml-auto flex items-center gap-3 text-[13px]">
                <Link
                  href={docsHref}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Docs ↗
                </Link>
                <Link
                  href="/api"
                  className="hidden text-muted-foreground transition-colors hover:text-foreground lg:inline"
                >
                  API ↗
                </Link>
              </div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
