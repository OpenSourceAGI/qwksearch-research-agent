"use client";

import { PlayShell } from "@/components/playground/PlayShell";
import { SearchPlayground } from "@/components/playground/SearchPlayground";

export default function PlaySearchPage() {
  return (
    <PlayShell title="Search" docsHref="/docs/search-quickstart">
      <SearchPlayground />
    </PlayShell>
  );
}
