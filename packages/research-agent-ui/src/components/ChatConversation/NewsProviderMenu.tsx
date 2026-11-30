/**
 * @fileoverview The settings cog on the homepage news card: a dropdown menu
 * (Radix, so it is keyboard operable — Enter/Space/arrows open and move,
 * Escape closes and returns focus to the cog) that switches the news provider.
 *
 * The choice is stored by `writeNewsProvider` under the `trendingNewsSource`
 * key, the same value the "Trending News Source" field in the settings page
 * edits, and the homepage re-reads it on the `client-config-changed` event it
 * fires — so this component holds no state of its own beyond what the homepage
 * hands it.
 */
'use client';
import { Settings } from 'lucide-react';
import { NEWS_PROVIDERS, resolveNewsProviderId, writeNewsProvider } from 'trending-news-api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';

export interface NewsProviderMenuProps {
  /** The provider in use; anything that is not a provider id counts as the default. */
  value?: string;
  /** Called after the choice is stored. */
  onChange?: (id: string) => void;
}

export default function NewsProviderMenu({ value, onChange }: NewsProviderMenuProps) {
  const current = resolveNewsProviderId(value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="News settings"
          title="News settings"
          className="flex items-center justify-center rounded-md p-0.5 opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current data-[state=open]:opacity-100"
        >
          <Settings size={14} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs text-muted-foreground">News source</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(id) => {
            const stored = writeNewsProvider(id);
            onChange?.(stored);
          }}
        >
          {NEWS_PROVIDERS.map((provider) => (
            <DropdownMenuRadioItem key={provider.id} value={provider.id} className="items-start">
              <span className="flex flex-col">
                <span>{provider.label}</span>
                <span className="text-xs text-muted-foreground">{provider.description}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
