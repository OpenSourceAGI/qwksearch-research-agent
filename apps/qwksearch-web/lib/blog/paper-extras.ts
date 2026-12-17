/**
 * Structured figure / methodology / code extras for paper-release posts.
 * Seeded demo posts look these up by slug; generic `paper`-tagged posts
 * still get the rails layout and markdown body without a chart.
 */

export type PaperFigurePoint = {
  id: string;
  label: string;
  series: "qwk" | "others";
  /** Cost per 1k queries (USD), or relative cost units. */
  cost: number;
  /** Accuracy percent 0–100. */
  accuracy: number;
};

export type PaperMethodologyBlock = {
  title: string;
  body: string;
};

export type PaperCodeSnippet = {
  title: string;
  language: string;
  code: string;
};

export type PaperExtras = {
  notice?: string;
  sampleQuestion?: string;
  methodology: PaperMethodologyBlock[];
  benchmark: {
    title: string;
    xLabel: string;
    yLabel: string;
    footnote?: string;
    points: PaperFigurePoint[];
  };
  code?: PaperCodeSnippet;
};

const CITECOMP_EXTRAS: PaperExtras = {
  notice:
    "Paper release — CiteComp evaluates multi-engine research agents on citation fidelity and multi-hop retrieval, not single-shot Q&A.",
  sampleQuestion:
    "A 2019 filing names a foundation that funded a public mural. A 2016 founder interview claims the art form has neighborhood acceptance. A 2012 profile of the same foundation says the artist works under an alias, favors circles, and studies human behavior. What is the exact title of the 2019 web entry as it appears on the foundation site?",
  methodology: [
    {
      title: "About the benchmark",
      body: "CiteComp is a 420-question suite for research agents: each item needs multi-hop retrieval, quote-faithful citations, and a verifiable final answer. Questions are held out from training corpora used by the Qwk research stack.",
    },
    {
      title: "Steps of reasoning",
      body: "100% multi-hop · 78% require at least one PDF or transcript · 64% need temporal cross-checks across two or more dated sources.",
    },
    {
      title: "Compute notes",
      body: "Cost is USD per 1,000 completed queries (CPM). Accuracy uses a fixed LLM grader against gold answers. Qwk Cite and Qwk Deep share the same tool loop; Deep raises retrieval budget and re-ranking depth.",
    },
  ],
  benchmark: {
    title: "CiteComp: accuracy vs cost",
    xLabel: "COST (CPM)",
    yLabel: "ACCURACY (%)",
    footnote: "CPM: USD per 1,000 requests. Cost on a linear scale. Demo figures for layout — not a published leaderboard claim.",
    points: [
      { id: "qwk-fast", label: "Qwk Fast", series: "qwk", cost: 12, accuracy: 11 },
      { id: "qwk-cite", label: "Qwk Cite", series: "qwk", cost: 48, accuracy: 22 },
      { id: "qwk-deep", label: "Qwk Deep", series: "qwk", cost: 180, accuracy: 31 },
      { id: "qwk-deep-x2", label: "Qwk Deep ×2", series: "qwk", cost: 360, accuracy: 38 },
      { id: "baseline-browse", label: "Generic browse LLM", series: "others", cost: 55, accuracy: 4 },
      { id: "search-agent", label: "Search+agent baseline", series: "others", cost: 220, accuracy: 14 },
      { id: "deep-research", label: "Deep-research API", series: "others", cost: 720, accuracy: 19 },
      { id: "human-2h", label: "Human (2h / Q)", series: "others", cost: 900, accuracy: 25 },
    ],
  },
  code: {
    title: "Run a cited research query",
    language: "typescript",
    code: `import { QwkSearch } from "@qwksearch/api-client";

const client = new QwkSearch({ apiKey: process.env.QWK_API_KEY });

const run = await client.research.execute({
  query:
    "Map adverse media, risk factors, and competitors for Acme Robotics",
  processor: "deep",
  cite: true,
});

console.log(run.answer);
console.log(run.citations);`,
  },
};

const PAPER_EXTRAS_BY_SLUG: Record<string, PaperExtras> = {
  "qwk-citecomp-deep-research": CITECOMP_EXTRAS,
};

export function getPaperExtras(slug: string): PaperExtras | null {
  return PAPER_EXTRAS_BY_SLUG[slug] ?? null;
}

export function formatBenchmarkMarkdownTable(
  benchmark: PaperExtras["benchmark"],
): string {
  const lines = [
    `| Series | Model | Cost (CPM) | Accuracy (%) |`,
    `| --- | --- | ---: | ---: |`,
    ...benchmark.points.map(
      (p) =>
        `| ${p.series === "qwk" ? "Qwk" : "Others"} | ${p.label} | ${p.cost} | ${p.accuracy} |`,
    ),
  ];
  return lines.join("\n");
}
