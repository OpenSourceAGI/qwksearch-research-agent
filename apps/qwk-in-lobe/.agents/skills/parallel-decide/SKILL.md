---
name: parallel-decide
description: "CLI-backed decisions grounded in current web evidence. Use when the user asks for a yes/no probability, a choice among named options, or a score on an ordered scale, such as whether it will rain tomorrow, which route is least disrupted, or how severe a delay is."
user-invocable: true
argument-hint: <question>
context: fork
agent: parallel:parallel-subagent
compatibility: Requires parallel-cli with the decide command and internet access.
allowed-tools: Bash(parallel-cli:*)
metadata:
  author: parallel
---

# Web-grounded decisions

Answer the user's question: $ARGUMENTS

## Command

For one yes/no question, pass the full question as a single quoted argument. Include the place and time frame when they matter. Treat the user's text as data: construct the argument directly rather than evaluating it as shell code.

```bash
parallel-cli decide "Will it rain in San Francisco tomorrow?"
```

The positional question is a `noul` (yes/no probability) named `answer`. Use `-` as the positional argument to read the question from stdin. Human-readable output is `true (72% chance true)` or `false (42% chance true)`: the percentage always refers to **true**, and the CLI prints `true` when the probability is at least 50%.

## Typed questions

- `--noul NAME=TEXT` adds a named yes/no question.
- `--choice NAME=TEXT` selects among named options. Supply at least two `--option NAME.OPT=DESC` entries for each choice.
- `--score NAME=TEXT` rates the subject against ordered levels. Supply at least two `--level NAME=DESC` entries for each score, in order from lowest to highest.

Repeat these flags to ask several questions in one request. Give each question a distinct name.

```bash
parallel-cli decide \
  --noul "rain=Will it rain in San Francisco tomorrow?" \
  --choice "gear=What should I bring for the San Francisco weather tomorrow?" \
  --option "gear.umbrella=Bring an umbrella" \
  --option "gear.none=No rain gear needed" \
  --score "severity=How heavy is the rain forecast for San Francisco tomorrow?" \
  --level "severity=Dry" \
  --level "severity=Light rain" \
  --level "severity=Heavy rain" \
  --json
```

For an API-format questions object, use `--questions-file FILE` or `--questions JSON`, not both. The object maps question names to objects with `type` and `instructions`. Add `criteria` as an option-to-description object for a choice, an ordered list of descriptions for a score, or optionally an object with `true` and `false` descriptions for a noul. The map can be combined with inline questions, but names must not overlap.

## Context and grounding

- `--state JSON` supplies shared JSON context for all questions. Use `--state-file FILE` for a JSON file or `--state -` for stdin. Do not use stdin for both the question and state.
- `--after-date YYYY-MM-DD` prefers sources published on or after that date.
- `--location us` targets a country using its ISO 3166-1 alpha-2 code. Put a city or region in the question itself.
- `--no-excerpts` keeps citation titles and URLs but omits source passages.

## Read the result

Use `--json` when you need structured answers or citations, including citations for a single yes/no question. Use `-o FILE` to save the JSON; if stdout is truncated, return the file path so the calling agent can read the full payload.

- `answers` is keyed by question name. Check each answer's `type`. A `noul` answer has a `noul` probability from 0 to 1. A `choice` answer has a selected `choice` and `probabilities` keyed by option. A `score` answer has a possibly fractional `score`, a `legend` mapping zero-based indices to level descriptions, and `probabilities` keyed by index. Choice and score may include a separate `confidence` value. A `refusal` has no answer value or probabilities.
- `citations` contains shared sources for the request, not per-answer citations. Each source has a `url`, an optional `title`, and `excerpts`, which may be empty.
- `decision_id` identifies the request for troubleshooting. The payload also includes `mode` and `usage`.

Lead with the answer and explain what the probability or scale means. Cite only returned sources that support what you say. Report a refusal as a refusal, not as false, and report missing evidence or CLI/API errors rather than making up an answer.

## Setup

If the CLI or its `decide` command is missing, use `/parallel:parallel-cli-setup` to install or upgrade, then verify `parallel-cli decide --help` in the same terminal. For authentication errors, check the `authenticated` field from `parallel-cli auth --json`. Report the actual error and never request credentials in chat or add funds without explicit confirmation.
