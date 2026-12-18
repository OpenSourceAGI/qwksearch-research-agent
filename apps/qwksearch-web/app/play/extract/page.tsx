"use client";

import { PlayShell } from "@/components/playground/PlayShell";
import { ExtractPlayground } from "@/components/playground/ExtractPlayground";

export default function PlayExtractPage() {
  return (
    <PlayShell title="Extract" docsHref="/docs/extract-quickstart">
      <ExtractPlayground />
    </PlayShell>
  );
}
