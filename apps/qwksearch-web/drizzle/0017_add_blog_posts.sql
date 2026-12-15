CREATE TABLE `blog_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`excerpt` text,
	`content` text DEFAULT '' NOT NULL,
	`cover_image_url` text,
	`author_name` text DEFAULT 'QwkSearch' NOT NULL,
	`author_role` text,
	`author_bio` text,
	`tags` text DEFAULT '[]',
	`status` text DEFAULT 'draft' NOT NULL,
	`published_at` integer,
	`created_by` text,
	`updated_by` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `blog_posts_slug_unique` ON `blog_posts` (`slug`);
--> statement-breakpoint
CREATE INDEX `idx_blog_posts_status_published_at` ON `blog_posts` (`status`,`published_at`);
--> statement-breakpoint
CREATE INDEX `idx_blog_posts_slug` ON `blog_posts` (`slug`);
--> statement-breakpoint
INSERT INTO `blog_posts` (
	`id`, `slug`, `title`, `excerpt`, `content`, `author_name`, `author_role`, `author_bio`, `tags`, `status`, `published_at`, `created_at`, `updated_at`
) VALUES
(
	'seed-blog-cite-once',
	'cite-once-write-everywhere',
	'Cite once, write everywhere',
	'How QwkSearch turns multi-engine search results into cited drafts in the REASON editor — without tab-hopping.',
	'# Cite once, write everywhere

Searching across engines is only half the job. The hard part is keeping every claim tied to a source while you draft.

QwkSearch extracts articles, PDFs, and transcripts into cited cards, then drops them into the REASON editor so your outline and bibliography stay in sync.

## What changes for researchers

- One search passes through 100+ engines with ranking and dedupe
- Reader mode keeps the quote, URL, and APA-ready citation together
- REASON treats sources as first-class blocks, not pasted URLs

## Try it

Open the research agent, run a query, and pin a few cards into a new document. Publish when the draft is ready — or keep iterating with your preferred model provider.
',
	'Alex Rivera',
	'Research lead',
	'Alex works on extraction quality and citation fidelity across the QwkSearch monorepo.',
	'["product","research","reason"]',
	'published',
	unixepoch('2026-03-01'),
	unixepoch('2026-03-01'),
	unixepoch('2026-03-01')
),
(
	'seed-blog-multi-engine',
	'multi-engine-search-without-the-noise',
	'Multi-engine search without the noise',
	'Why aggregating 75+ search adapters still needs ranking, domain signals, and a calm results UI.',
	'# Multi-engine search without the noise

More engines are not automatically better answers. Without ranking and domain context, you drown in duplicates.

QwkSearch fans a query out through adapters, then folds results with domain rank and source labels so the first screen stays readable.

## Design principles

1. **Dedupe early** — identical URLs collapse before the UI renders
2. **Surface provenance** — engine + domain badges stay visible
3. **Defer clutter** — filters and advanced engines stay one click away

The goal is speed with accountability: you should know *where* a result came from before you open it.
',
	'Morgan Lee',
	'Search engineer',
	'Morgan maintains the search-web-api adapters and ranking pipeline.',
	'["search","engineering"]',
	'published',
	unixepoch('2026-03-08'),
	unixepoch('2026-03-08'),
	unixepoch('2026-03-08')
),
(
	'seed-blog-skills-memory',
	'skills-memory-for-research-agents',
	'Skills & Memory for research agents',
	'A practical look at per-user skill toggles and why agent memory should stay inspectable.',
	'# Skills & Memory for research agents

Agents get better when operators can see which tools are on, and which memories influence the next turn.

In QwkSearch, Skills & Memory is a settings panel — not a hidden prompt dump. Toggle tools, review what the agent remembers, and keep the loop auditable.

## Why this matters

Black-box agents are hard to trust on citations. Transparent skills make failures diagnosable: if a PDF extract was off, you know whether the PDF tool was even enabled.

Ship skills deliberately. Measure them. Keep the human in charge of the toolkit.
',
	'Sam Okonkwo',
	'Agent platform',
	'Sam builds orchestration and memory surfaces in chat-agent-toolkit.',
	'["agents","product"]',
	'published',
	unixepoch('2026-03-15'),
	unixepoch('2026-03-15'),
	unixepoch('2026-03-15')
);
