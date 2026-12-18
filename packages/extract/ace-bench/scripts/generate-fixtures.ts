/**
 * Regenerates ACE-BENCH fixture sources + catalog.ts.
 * Run: `bun run generate:fixtures` from packages/extract/ace-bench.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AceFixture } from "../src/types";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = join(ROOT, "src/fixtures/sources");

mkdirSync(SOURCES, { recursive: true });

function padParagraph(text: string): string {
  // Readability / Mercury need enough prose to prefer the article over chrome.
  const filler =
    " Additional reporting confirms the details across multiple independent datasets, interviews and archival records that researchers reviewed for this story.";
  let out = text;
  while (out.split(/\s+/).length < 55) out += filler;
  return out;
}

function webHtml(opts: {
  title: string;
  author: string;
  date: string;
  site: string;
  paragraphs: string[];
  noise?: string[];
}): string {
  const body = opts.paragraphs.map((p) => `<p>${padParagraph(p)}</p>`).join("\n");
  return `<!doctype html>
<html><head>
<title>${opts.title} - ${opts.site}</title>
<meta property="og:title" content="${opts.title}">
<meta property="og:site_name" content="${opts.site}">
<meta name="author" content="${opts.author}">
<meta property="article:published_time" content="${opts.date}T12:00:00Z">
<script>var tracking = "SCRIPT_NOISE";</script>
</head><body>
<header id="site-header"><nav><a href="/">Home</a> <a href="/news">News</a> <a href="/about">About</a></nav></header>
<div class="sidebar widget"><h3>Related</h3><ul><li><a href="/a">Related story noise</a></li><li><a href="/b">Subscribe to newsletter</a></li></ul></div>
<article class="post content entry">
<h1>${opts.title}</h1>
<p class="byline">By ${opts.author}</p>
${body}
</article>
<div id="comments" class="comment-list"><p>COMMENT_NOISE first!</p></div>
<footer class="footer"><p>FOOTER_NOISE copyright ${opts.site}</p></footer>
</body></html>`;
}

function pdfHtml(opts: {
  title: string;
  author: string;
  date: string;
  abstract: string;
  sections: Array<{ heading: string; text: string }>;
}): string {
  const sections = opts.sections
    .map((s) => `<h2>${s.heading}</h2><p>${s.text}</p>`)
    .join("\n");
  return `<!doctype html>
<html><head>
<title>${opts.title}</title>
<meta name="author" content="${opts.author}">
<meta name="citation_title" content="${opts.title}">
<meta name="citation_author" content="${opts.author}">
<meta name="citation_publication_date" content="${opts.date}">
<meta property="og:site_name" content="arXiv">
</head><body>
<article>
<h1>${opts.title}</h1>
<p class="authors">${opts.author}</p>
<p class="abstract"><strong>Abstract.</strong> ${opts.abstract}</p>
${sections}
</article>
</body></html>`;
}

const WEB_SPECS = [
  {
    id: "web-ocean-heat",
    url: "https://www.example-times.com/2024/03/05/science/ocean-heat.html",
    title: "Oceans Hit Record Heat",
    author: "Maria Santos",
    date: "2024-03-05",
    site: "Example Times",
    paragraphs: [
      "Sea surface temperatures reached a new high in February, scientists said after reviewing buoy and satellite data across the Pacific and Atlantic basins.",
      "Marine heatwaves disrupt fisheries and coral reefs, and the February anomaly was the largest in the instrumental record kept since the nineteen eighties.",
      "Researchers urged faster cuts to greenhouse gas emissions and expanded ocean observing systems to track extremes.",
    ],
  },
  {
    id: "web-rates-rise",
    url: "https://www.example-ledger.com/2024/06/12/economy/rates-rise.html",
    title: "Rates Rise Again",
    author: "James Chen",
    date: "2024-06-12",
    site: "Example Ledger",
    paragraphs: [
      "The central bank raised rates for the third time this year, citing stubborn inflation in services and housing.",
      "Bond markets sold off as traders priced a higher path for policy through the autumn meeting calendar.",
      "Analysts said households with floating mortgages will feel the increase within two billing cycles.",
    ],
  },
  {
    id: "web-chip-export",
    url: "https://tech.example.org/2023/11/02/chips-export-controls",
    title: "Chip Export Controls Expand",
    author: "Priya Nair",
    date: "2023-11-02",
    site: "Tech Example",
    paragraphs: [
      "New rules restrict shipments of advanced accelerators used to train large language models.",
      "Semiconductor makers warned that compliance will reshape supply chains across foundries in Asia.",
      "Policy makers framed the controls as a national security measure rather than an industrial strategy.",
    ],
  },
  {
    id: "web-vaccine-trial",
    url: "https://health.example.net/2022/09/18/vaccine-trial-results",
    title: "Vaccine Trial Shows Strong Protection",
    author: "Dr. Helen Park",
    date: "2022-09-18",
    site: "Health Example",
    paragraphs: [
      "A phase three trial enrolled twenty thousand adults and reported eighty nine percent efficacy against severe disease.",
      "Side effects were mostly mild, with fatigue and injection site pain resolving within forty eight hours.",
      "Regulators said they will review the full dossier before any authorization decision.",
    ],
  },
  {
    id: "web-city-transit",
    url: "https://metro.example.com/2024/01/09/transit-expansion",
    title: "City Approves Transit Expansion",
    author: "Omar Haddad",
    date: "2024-01-09",
    site: "Metro Example",
    paragraphs: [
      "The council voted to fund three new light rail lines connecting suburbs to the downtown employment corridor.",
      "Construction is scheduled to begin next spring with staggered openings through twenty thirty.",
      "Advocates argued the plan will cut commute times and reduce roadway congestion during peak hours.",
    ],
  },
  {
    id: "web-wildlife-corridor",
    url: "https://nature.example.org/2021/05/22/wildlife-corridor",
    title: "Wildlife Corridor Restored",
    author: "Lina Ortega",
    date: "2021-05-22",
    site: "Nature Example",
    paragraphs: [
      "Biologists reconnected fragmented habitats along a two hundred kilometer river valley.",
      "Camera traps already show deer, lynx and migratory birds using the newly planted underpasses.",
      "The project blends private ranch easements with public land management agreements.",
    ],
  },
  {
    id: "web-open-source",
    url: "https://dev.example.io/blog/2024/02/14/open-source-funding",
    title: "Open Source Funding Models Evolve",
    author: "Chris Alvarez",
    date: "2024-02-14",
    site: "Dev Example",
    paragraphs: [
      "Maintainers described how sponsorship marketplaces and foundation grants now cover core infrastructure work.",
      "Companies that depend on critical libraries are experimenting with paid support contracts without forking communities.",
      "The article surveys license choices that keep research tooling free while funding security audits.",
    ],
  },
  {
    id: "web-climate-report",
    url: "https://science.example.edu/news/2023/08/01/climate-assessment",
    title: "Regional Climate Assessment Released",
    author: "Aisha Rahman",
    date: "2023-08-01",
    site: "Science Example",
    paragraphs: [
      "The multi agency report projects hotter summers and heavier rainfall extremes for the next three decades.",
      "Adaptation chapters cover water storage, wildfire buffers and heat health programs for cities.",
      "Authors emphasize uncertainty ranges rather than single point forecasts for planning agencies.",
    ],
  },
  {
    id: "web-museum-exhibit",
    url: "https://arts.example.museum/exhibitions/2024/light-and-matter",
    title: "Light and Matter Exhibition Opens",
    author: "Sophie Martin",
    date: "2024-04-03",
    site: "Arts Museum",
    paragraphs: [
      "The show pairs historical optical instruments with contemporary installations that play with perception.",
      "Curators invite visitors to walk through rooms that shift color temperature as sensors track movement.",
      "Educational programs for schools include workshops on the physics of lenses and pigments.",
    ],
  },
  {
    id: "web-space-probe",
    url: "https://space.example.gov/2024/07/21/probe-flyby",
    title: "Probe Completes Outer Planet Flyby",
    author: "NASA Newsroom",
    date: "2024-07-21",
    site: "Space Example",
    paragraphs: [
      "Telemetry confirmed a successful closest approach with all instruments collecting data as planned.",
      "Images of ice plumes will be downlinked over the coming weeks for atmospheric chemistry analysis.",
      "Mission controllers praised the autonomy software that adjusted thrusters during the encounter.",
    ],
  },
  {
    id: "web-education-policy",
    url: "https://edu.example.org/policy/2023/literacy-hours",
    title: "Literacy Hours Mandate Debated",
    author: "Rebecca Liu",
    date: "2023-03-15",
    site: "Edu Example",
    paragraphs: [
      "Lawmakers proposed a daily dedicated reading block for elementary grades statewide.",
      "Teachers unions asked for curriculum flexibility and funding for classroom libraries.",
      "Early pilots showed gains in fluency scores among third graders after one academic year.",
    ],
  },
  {
    id: "web-cybersecurity",
    url: "https://security.example.com/alerts/2024/ransomware-hospitals",
    title: "Hospitals Face Ransomware Wave",
    author: "Diego Morales",
    date: "2024-05-11",
    site: "Security Example",
    paragraphs: [
      "Incident responders documented a campaign targeting outdated remote access appliances.",
      "Facilities that isolated imaging networks recovered clinical workflows faster after outages.",
      "Guidance urges multifactor authentication and offline backups tested quarterly.",
    ],
  },
  {
    id: "web-agriculture",
    url: "https://ag.example.co/stories/2022/drought-resistant-wheat",
    title: "Drought Resistant Wheat Advances",
    author: "Fatima Al-Sayed",
    date: "2022-11-30",
    site: "Ag Example",
    paragraphs: [
      "Field trials in arid regions produced stable yields with thirty percent less irrigation water.",
      "Breeders combined traditional crossing with marker assisted selection for root depth traits.",
      "Cooperatives plan limited commercial seed release pending further quality testing.",
    ],
  },
  {
    id: "web-labor-market",
    url: "https://economy.example.com/2024/jobs-report-april",
    title: "Jobs Report Shows Steady Hiring",
    author: "Nathan Brooks",
    date: "2024-05-03",
    site: "Economy Example",
    paragraphs: [
      "Employers added more jobs than forecast while the unemployment rate held near historic lows.",
      "Wage growth cooled slightly, easing some pressure on services inflation measures.",
      "Economists cautioned that revisions could alter the picture when more complete data arrive.",
    ],
  },
  {
    id: "web-local-election",
    url: "https://politics.example.org/2023/mayoral-results",
    title: "Mayoral Race Goes to Recount",
    author: "Elena Vargas",
    date: "2023-11-08",
    site: "Politics Example",
    paragraphs: [
      "Unofficial tallies put the top two candidates within a few hundred votes citywide.",
      "Election officials scheduled a machine recount and invited party observers to every site.",
      "Both campaigns urged supporters to remain patient while provisional ballots are verified.",
    ],
  },
  {
    id: "web-food-science",
    url: "https://food.example.lab/2024/fermentation-proteins",
    title: "Fermentation Proteins Scale Up",
    author: "Kenji Watanabe",
    date: "2024-02-27",
    site: "Food Lab",
    paragraphs: [
      "Startups reported cheaper bioreactor runs that bring alternative proteins closer to commodity prices.",
      "Sensory panels preferred blends that combine mycelium with pea protein for texture.",
      "Regulators are reviewing novel food dossiers for labeling and allergen disclosure.",
    ],
  },
  {
    id: "web-urban-housing",
    url: "https://housing.example.org/2023/missing-middle",
    title: "Missing Middle Housing Gains Support",
    author: "Grace Kim",
    date: "2023-06-19",
    site: "Housing Example",
    paragraphs: [
      "Zoning reforms allow duplexes and fourplexes near transit without lengthy variance hearings.",
      "Neighborhood groups split between concerns about parking and hopes for more affordable rentals.",
      "City planners published design standards meant to keep new buildings compatible with existing streets.",
    ],
  },
  {
    id: "web-music-archive",
    url: "https://culture.example.net/2024/digitizing-folk-recordings",
    title: "Digitizing Folk Recordings",
    author: "Tomás Silva",
    date: "2024-08-12",
    site: "Culture Example",
    paragraphs: [
      "Archivists restored fragile tapes from community radio stations spanning five decades.",
      "The public portal lets listeners explore songs by region, language and instrument.",
      "Grants covered both conservation labs and rights clearance for educational use.",
    ],
  },
  {
    id: "web-ai-eval",
    url: "https://ml.example.ai/posts/2024/eval-harness",
    title: "Evaluation Harness for Extractors",
    author: "Jordan Lee",
    date: "2024-09-01",
    site: "ML Example",
    paragraphs: [
      "The team released a fixture driven benchmark that scores citation and content extraction quality.",
      "Soft substring matchers tolerate formatting differences while catching missing authors or dates.",
      "Continuous integration runs the suite offline so flaky live fetches never block merges.",
    ],
  },
  {
    id: "web-shipping",
    url: "https://logistics.example.com/2023/port-automation",
    title: "Ports Automate Container Yards",
    author: "Ingrid Foss",
    date: "2023-10-17",
    site: "Logistics Example",
    paragraphs: [
      "Automated stacking cranes cut truck turn times during peak import seasons.",
      "Unions negotiated training pathways so operators move into remote control centers.",
      "Analysts expect smoother schedules when software coordinates vessel berths and rail departures.",
    ],
  },
] as const;

const PDF_SPECS = [
  {
    id: "pdf-attention",
    url: "https://arxiv.org/pdf/1706.03762",
    title: "Attention Is All You Need",
    author: "Ashish Vaswani",
    date: "2017-06-12",
    abstract:
      "We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Recurrent neural networks and convolutional models have been established as state of the art approaches in sequence modeling and transduction problems such as language modeling and machine translation.",
      },
      {
        heading: "2 Background",
        text: "The goal of reducing sequential computation also forms the foundation of the Extended Neural GPU, ByteNet and ConvS2S, all of which use convolutional neural networks as basic building block.",
      },
    ],
  },
  {
    id: "pdf-bert",
    url: "https://arxiv.org/pdf/1810.04805",
    title: "BERT: Pre-training of Deep Bidirectional Transformers",
    author: "Jacob Devlin",
    date: "2018-10-11",
    abstract:
      "We introduce a new language representation model called BERT, which stands for Bidirectional Encoder Representations from Transformers.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Language model pre-training has been shown to be effective for improving many natural language processing tasks.",
      },
      {
        heading: "3 BERT",
        text: "BERT is designed to pre-train deep bidirectional representations from unlabeled text by jointly conditioning on both left and right context.",
      },
    ],
  },
  {
    id: "pdf-resnet",
    url: "https://arxiv.org/pdf/1512.03385",
    title: "Deep Residual Learning for Image Recognition",
    author: "Kaiming He",
    date: "2015-12-10",
    abstract:
      "Deeper neural networks are more difficult to train. We present a residual learning framework to ease the training of networks that are substantially deeper than those used previously.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Deep convolutional neural networks have led to a series of breakthroughs for image classification.",
      },
    ],
  },
  {
    id: "pdf-gpt2",
    url: "https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf",
    title: "Language Models are Unsupervised Multitask Learners",
    author: "Alec Radford",
    date: "2019-02-14",
    abstract:
      "Natural language processing tasks typically require labeled datasets. We demonstrate that language models begin to learn tasks without any explicit supervision when trained on a new dataset of millions of webpages.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Self-supervised objectives have become an effective replacement for supervised learning in many natural language settings.",
      },
    ],
  },
  {
    id: "pdf-clip",
    url: "https://arxiv.org/pdf/2103.00020",
    title: "Learning Transferable Visual Models From Natural Language Supervision",
    author: "Alec Radford",
    date: "2021-02-26",
    abstract:
      "State of the art computer vision systems are trained to predict a fixed set of predetermined object categories. We demonstrate transferrable visual models learned from natural language supervision.",
    sections: [
      {
        heading: "1 Introduction and Motivating Work",
        text: "Pre-training methods that learn directly from raw text have revolutionized natural language processing over the last few years.",
      },
    ],
  },
  {
    id: "pdf-alphafold",
    url: "https://www.nature.com/articles/s41586-021-03819-2.pdf",
    title: "Highly accurate protein structure prediction with AlphaFold",
    author: "John Jumper",
    date: "2021-07-15",
    abstract:
      "Proteins are essential to life, and understanding their structure can facilitate a mechanistic understanding of their function.",
    sections: [
      {
        heading: "Main",
        text: "AlphaFold demonstrates accuracy competitive with experimental structures in a majority of cases and greatly expands structural coverage.",
      },
    ],
  },
  {
    id: "pdf-llama",
    url: "https://arxiv.org/pdf/2302.13971",
    title: "LLaMA: Open and Efficient Foundation Language Models",
    author: "Hugo Touvron",
    date: "2023-02-27",
    abstract:
      "We introduce LLaMA, a collection of foundation language models ranging from 7B to 65B parameters.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Large language models have shown promising results on a wide range of tasks through few-shot learning.",
      },
    ],
  },
  {
    id: "pdf-diffusion",
    url: "https://arxiv.org/pdf/2006.11239",
    title: "Denoising Diffusion Probabilistic Models",
    author: "Jonathan Ho",
    date: "2020-06-19",
    abstract:
      "We present high quality image synthesis results using diffusion probabilistic models, a class of latent variable models inspired by nonequilibrium thermodynamics.",
    sections: [
      {
        heading: "1 Introduction",
        text: "Diffusion probabilistic models are latent variable models of the form of a Markov chain trained using variational inference.",
      },
    ],
  },
  {
    id: "pdf-rag",
    url: "https://arxiv.org/pdf/2005.11401",
    title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
    author: "Patrick Lewis",
    date: "2020-05-22",
    abstract:
      "Large pre-trained language models have been shown to store factual knowledge in their parameters, yet their ability to access and precisely manipulate knowledge remains limited.",
    sections: [
      {
        heading: "1 Introduction",
        text: "We explore a general-purpose fine-tuning recipe for retrieval-augmented generation that combines pre-trained parametric and non-parametric memory.",
      },
    ],
  },
  {
    id: "pdf-whisper",
    url: "https://cdn.openai.com/papers/whisper.pdf",
    title: "Robust Speech Recognition via Large-Scale Weak Supervision",
    author: "Alec Radford",
    date: "2022-09-21",
    abstract:
      "We study the capabilities of speech processing systems trained to predict transcriptions of audio on the internet scale.",
    sections: [
      {
        heading: "1 Introduction",
        text: "The ability of deep learning systems to recognize speech has grown dramatically with increases in model and dataset size.",
      },
    ],
  },
] as const;

const YT_SPECS = [
  {
    id: "yt-transformers-talk",
    url: "https://www.youtube.com/watch?v=SZorAJ4I-sA",
    title: "Transformer Architecture Explained",
    transcript:
      "Welcome back. Today we walk through the Transformer architecture step by step. Self attention lets every token attend to every other token in the sequence. Multi head attention runs several attention operations in parallel and concatenates the results. Positional encodings inject order information because attention alone is permutation invariant. Feed forward layers then transform each position independently before the residual connections and layer normalization.",
  },
  {
    id: "yt-pdf-ocr",
    url: "https://www.youtube.com/watch?v=ocr-demo-ace01",
    title: "PDF OCR Pipeline Demo",
    transcript:
      "In this demo we convert a scanned PDF into structured HTML. First we detect which pages need OCR. Then Docling runs on those pages only while digital text pages stay on the fast path. The output preserves headings, lists and footnotes so citations remain usable.",
  },
  {
    id: "yt-web-scraping",
    url: "https://www.youtube.com/watch?v=scrape-ace02",
    title: "Reliable Web Scraping Tips",
    transcript:
      "Bot detection breaks naive scrapers. Prefer semantic extraction with Readability after you obtain HTML. When JavaScript rendering is required, route through a headless browser service and then run citation extraction on the cleaned document.",
  },
  {
    id: "yt-citation-styles",
    url: "https://www.youtube.com/watch?v=cite-ace03",
    title: "APA MLA Chicago in Practice",
    transcript:
      "APA emphasizes author and date. MLA emphasizes author and page. Chicago notes and bibliography differ from author date. Automated extractors should keep confidence scores when a byline is ambiguous so researchers can review flagged fields.",
  },
  {
    id: "yt-search-engines",
    url: "https://www.youtube.com/watch?v=search-ace04",
    title: "Meta Search Across Engines",
    transcript:
      "Meta search queries many engines, deduplicates URLs and ranks by signals like domain authority and recency. QwkSearch exposes this through agent search so citation lookup can resolve a reference string to candidate source URLs.",
  },
  {
    id: "yt-youtube-transcripts",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    title: "Never Gonna Give You Up",
    transcript:
      "We're no strangers to love. You know the rules and so do I. A full commitment's what I'm thinking of. You wouldn't get this from any other guy.",
  },
  {
    id: "yt-research-agent",
    url: "https://www.youtube.com/watch?v=agent-ace05",
    title: "Building a Research Agent",
    transcript:
      "A research agent searches, extracts articles, cites sources and drafts an outline. The extraction benchmark ensures regressions in title author date or body text are caught before release. Fixture mode keeps continuous integration deterministic.",
  },
  {
    id: "yt-cloudflare-workers",
    url: "https://www.youtube.com/watch?v=workers-ace06",
    title: "Extractors on Cloudflare Workers",
    transcript:
      "Edge runtimes need careful bundling. Keep pdfjs behind a dynamic import. Prefer slim citation databases unless you explicitly load the full names list. Timeouts should fail with structured errors instead of hanging the isolate.",
  },
  {
    id: "yt-reader-mode",
    url: "https://www.youtube.com/watch?v=reader-ace07",
    title: "Reader Mode UX Patterns",
    transcript:
      "Reader mode should show the citation, word count and clean article HTML. Progressive disclosure keeps metadata available without crowding the first viewport. Keyboard shortcuts help power users navigate headings.",
  },
  {
    id: "yt-eval-driven",
    url: "https://www.youtube.com/watch?v=eval-ace08",
    title: "Eval Driven Extraction",
    transcript:
      "ACE BENCH stores expected substrings rather than brittle exact strings. That tolerates punctuation changes while still requiring oceans heat or transformer abstract phrases to appear. Live mode is opt in for nightly jobs.",
  },
] as const;

const CITE_SEARCH_SPECS = [
  {
    id: "cite-search-attention",
    url: "https://arxiv.org/abs/1706.03762",
    title: "Find Attention Is All You Need",
    query: "Attention Is All You Need Vaswani Transformer",
    cat: "science",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["Attention"],
    mockResults: [
      {
        title: "Attention Is All You Need",
        url: "https://arxiv.org/abs/1706.03762",
        content: "Transformer architecture paper",
        engine: "fixture",
      },
      {
        title: "Attention Is All You Need PDF",
        url: "https://arxiv.org/pdf/1706.03762",
        content: "PDF version",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-bert",
    url: "https://arxiv.org/abs/1810.04805",
    title: "Find BERT paper",
    query: "BERT Devlin bidirectional transformers",
    cat: "science",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["BERT"],
    mockResults: [
      {
        title: "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
        url: "https://arxiv.org/abs/1810.04805",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-resnet",
    url: "https://arxiv.org/abs/1512.03385",
    title: "Find ResNet paper",
    query: "Deep Residual Learning for Image Recognition He",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["Residual"],
    mockResults: [
      {
        title: "Deep Residual Learning for Image Recognition",
        url: "https://arxiv.org/pdf/1512.03385",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-whisper",
    url: "https://openai.com/research/whisper",
    title: "Find Whisper speech paper",
    query: "Robust Speech Recognition via Large-Scale Weak Supervision Whisper",
    resultUrlIncludes: ["openai.com"],
    resultTitleIncludes: ["Speech"],
    mockResults: [
      {
        title: "Robust Speech Recognition via Large-Scale Weak Supervision",
        url: "https://cdn.openai.com/papers/whisper.pdf",
        engine: "fixture",
      },
      {
        title: "Introducing Whisper",
        url: "https://openai.com/index/whisper/",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-alphafold",
    url: "https://www.nature.com/articles/s41586-021-03819-2",
    title: "Find AlphaFold Nature paper",
    query: "AlphaFold protein structure prediction Jumper",
    resultUrlIncludes: ["nature.com"],
    resultTitleIncludes: ["AlphaFold"],
    mockResults: [
      {
        title: "Highly accurate protein structure prediction with AlphaFold",
        url: "https://www.nature.com/articles/s41586-021-03819-2",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-rag",
    url: "https://arxiv.org/abs/2005.11401",
    title: "Find RAG paper",
    query: "Retrieval-Augmented Generation Lewis Facebook AI",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["Retrieval"],
    mockResults: [
      {
        title: "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks",
        url: "https://arxiv.org/abs/2005.11401",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-diffusion",
    url: "https://arxiv.org/abs/2006.11239",
    title: "Find DDPM paper",
    query: "Denoising Diffusion Probabilistic Models Ho",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["Diffusion"],
    mockResults: [
      {
        title: "Denoising Diffusion Probabilistic Models",
        url: "https://arxiv.org/pdf/2006.11239",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-llama",
    url: "https://arxiv.org/abs/2302.13971",
    title: "Find LLaMA paper",
    query: "LLaMA Open and Efficient Foundation Language Models Touvron",
    resultUrlIncludes: ["arxiv.org"],
    resultTitleIncludes: ["LLaMA"],
    mockResults: [
      {
        title: "LLaMA: Open and Efficient Foundation Language Models",
        url: "https://arxiv.org/abs/2302.13971",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-extract-js",
    url: "https://extract.js.org",
    title: "Find extract.js.org docs",
    query: "extract.js.org extract-webpage extract-pdf citation",
    resultUrlIncludes: ["extract.js.org"],
    resultTitleIncludes: ["extract"],
    mockResults: [
      {
        title: "extract.js.org — PDF, webpage and YouTube extraction",
        url: "https://extract.js.org/docs",
        engine: "fixture",
      },
      {
        title: "extract-webpage on npm",
        url: "https://www.npmjs.com/package/extract-webpage",
        engine: "fixture",
      },
    ],
  },
  {
    id: "cite-search-qwksearch",
    url: "https://qwksearch.com",
    title: "Find QwkSearch product",
    query: "QwkSearch research agent meta search citation",
    resultUrlIncludes: ["qwksearch.com"],
    resultTitleIncludes: ["QwkSearch"],
    mockResults: [
      {
        title: "QwkSearch — AI research agent",
        url: "https://qwksearch.com",
        engine: "fixture",
      },
      {
        title: "QwkSearch API docs",
        url: "https://opensourceagi.app/api",
        engine: "fixture",
      },
    ],
  },
] as const;

const fixtures: AceFixture[] = [];

for (const spec of WEB_SPECS) {
  const file = `${spec.id}.html`;
  writeFileSync(
    join(SOURCES, file),
    webHtml({
      title: spec.title,
      author: spec.author,
      date: spec.date,
      site: spec.site,
      paragraphs: [...spec.paragraphs],
    }),
  );
  const year = spec.date.slice(0, 4);
  fixtures.push({
    id: spec.id,
    kind: "web",
    url: spec.url,
    title: spec.title,
    tags: ["web", "article"],
    sourceFile: file,
    expected: {
      cite: {
        titleIncludes: [spec.title.split(" ")[0]!, spec.title.split(" ").at(-1)!],
        authorIncludes: [spec.author.split(" ").at(-1)!],
        dateIncludes: [year],
        sourceIncludes: [spec.site.split(" ")[0]!],
      },
      content: {
        contains: [spec.paragraphs[0]!.slice(0, 32)],
        notContains: ["FOOTER_NOISE", "Related story noise", "COMMENT_NOISE", "SCRIPT_NOISE"],
        minWordCount: 80,
      },
    },
  });
}

for (const spec of PDF_SPECS) {
  const file = `${spec.id}.html`;
  writeFileSync(
    join(SOURCES, file),
    pdfHtml({
      title: spec.title,
      author: spec.author,
      date: spec.date,
      abstract: spec.abstract,
      sections: [...spec.sections],
    }),
  );
  fixtures.push({
    id: spec.id,
    kind: "pdf",
    url: spec.url,
    title: spec.title,
    tags: ["pdf", "paper"],
    sourceFile: file,
    expected: {
      cite: {
        titleIncludes: [spec.title.split(":")[0]!.split(" ")[0]!],
        authorIncludes: [spec.author.split(" ").at(-1)!],
        dateIncludes: [spec.date.slice(0, 4)],
      },
      content: {
        contains: [spec.abstract.slice(0, 40)],
        minWordCount: 30,
      },
    },
  });
}

for (const spec of YT_SPECS) {
  const file = `${spec.id}.txt`;
  writeFileSync(join(SOURCES, file), spec.transcript);
  fixtures.push({
    id: spec.id,
    kind: "youtube",
    url: spec.url,
    title: spec.title,
    tags: ["youtube", "transcript"],
    sourceFile: file,
    expected: {
      cite: {
        titleIncludes: [spec.title.split(" ")[0]!],
      },
      content: {
        contains: [spec.transcript.slice(0, 24)],
        minWordCount: 20,
      },
    },
  });
}

for (const spec of CITE_SEARCH_SPECS) {
  fixtures.push({
    id: spec.id,
    kind: "cite-search",
    url: spec.url,
    title: spec.title,
    tags: ["cite-search", "qwksearch"],
    expected: {
      citeSearch: {
        query: spec.query,
        cat: "cat" in spec ? spec.cat : undefined,
        resultUrlIncludes: [...spec.resultUrlIncludes],
        resultTitleIncludes: [...spec.resultTitleIncludes],
        minResults: 1,
        mockResults: spec.mockResults.map((m) => ({ ...m })),
      },
    },
  });
}

const catalogPath = join(ROOT, "src/fixtures/catalog.ts");
const catalog = `/* Autogenerated by scripts/generate-fixtures.ts — do not edit by hand. */
import type { AceFixture } from "../types";

export const ACE_FIXTURES: AceFixture[] = ${JSON.stringify(fixtures, null, 2)};

export const ACE_FIXTURE_COUNT = ACE_FIXTURES.length;
`;

writeFileSync(catalogPath, catalog);

const counts = fixtures.reduce(
  (acc, fx) => {
    acc[fx.kind] = (acc[fx.kind] || 0) + 1;
    return acc;
  },
  {} as Record<string, number>,
);

console.log(`Wrote ${fixtures.length} fixtures → ${catalogPath}`);
console.log(counts);
