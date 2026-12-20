import type { BlogPostRow } from "./posts";

/** Canonical slug for the CiteComp paper-release demo (also seeded in 0018). */
export const DEMO_PAPER_SLUG = "qwk-citecomp-deep-research";

/**
 * In-memory fallback when D1 has not applied `0018_seed_paper_release` yet.
 * Same content as the SQL seed so `/blog/qwk-citecomp-deep-research` is viewable
 * in local/dev before migrate.
 */
export function getDemoPaperPost(slug: string): BlogPostRow | null {
  if (slug !== DEMO_PAPER_SLUG) return null;
  const stamp = new Date("2026-04-02T12:00:00.000Z");
  return {
    id: "seed-blog-citecomp-paper",
    slug: DEMO_PAPER_SLUG,
    title: "CiteComp: deep research with citations that hold up",
    excerpt:
      "Qwk Deep and Qwk Cite set a cost-aware curve on CiteComp — a multi-hop benchmark that grades both the answer and the supporting quotes.",
    content: `## The deep research challenge

CiteComp asks research agents to do the work that matters for diligence and investigation: follow clues across dated sources, keep every claim tied to a quote, and land on a verifiable answer.

Unlike single-hop fact lookup, these questions resist a one-shot search. Agents must reformulate queries when the first trail goes cold, open PDFs and transcripts, and reconcile conflicting dates without inventing bridges.

Human experts with a two-hour budget still miss most of the suite. The failure mode is familiar: a near-miss citation that sounds right but does not support the claim.

## What CiteComp measures

- **Answer accuracy** against a fixed gold set
- **Citation fidelity** — quoted spans must appear in the cited source
- **Multi-hop coverage** — required intermediate facts cannot be skipped

The Qwk research loop fans a query across search adapters, extracts cited cards, then writes with those cards as first-class blocks in REASON. Qwk Cite keeps a lean retrieval budget; Qwk Deep raises re-ranking depth and source fan-out.

## Why cost curves matter

A single “deep research” SKU hides the tradeoff operators actually need: dial spend up for high-stakes diligence, dial it down for routine monitoring. CiteComp plots that frontier so product choices stay honest.

Open the figure below for accuracy versus cost (CPM). Methodology notes sit beside the chart on desktop and collapse under **Methodology** on mobile.

## Build with Qwk

Use the research agent with citation mode on, or call the API with \`processor: "deep"\` and \`cite: true\`. Pin extracted cards into REASON when you want the outline and bibliography to stay in sync.
`,
    coverImageUrl: null,
    authorName: "Alex Rivera",
    authorRole: "Research lead",
    authorBio:
      "Alex works on extraction quality, citation fidelity, and paper-style research releases across the QwkSearch monorepo.",
    tags: ["paper", "benchmarks", "research"],
    status: "published",
    publishedAt: stamp,
    createdBy: null,
    updatedBy: null,
    createdAt: stamp,
    updatedAt: stamp,
  };
}
