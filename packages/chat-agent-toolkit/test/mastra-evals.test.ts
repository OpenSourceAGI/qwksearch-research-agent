/**
 * @fileoverview Unit tests for Mastra heuristic eval scorers.
 */
import { describe, expect, it } from "vitest";
import {
  coherenceEval,
  factualityEval,
  relevanceEval,
  runEvalSuite,
  toxicityEval,
} from "../src/mastra/evals";

describe("factualityEval", () => {
  it("scores low when there is no grounding evidence", async () => {
    const result = await factualityEval("The sky is blue.");
    expect(result.score).toBe(0.3);
    expect(result.reason).toMatch(/no grounding evidence/i);
  });

  it("rewards source attribution, URLs, and matching sources", async () => {
    const result = await factualityEval(
      "According to NASA the earth orbits the sun. https://nasa.gov/orbit",
      "What does the earth orbit?",
      ["NASA"],
    );
    expect(result.score).toBe(1);
    expect(result.reason).toMatch(/source attribution/i);
    expect(result.reason).toMatch(/URL/i);
    expect(result.reason).toMatch(/matches provided source/i);
  });
});

describe("relevanceEval", () => {
  it("flags low overlap and short answers", async () => {
    const result = await relevanceEval("ok", "photosynthesis chlorophyll plants");
    expect(result.score).toBeLessThan(0.5);
    expect(result.reason).toMatch(/low keyword overlap/i);
    expect(result.reason).toMatch(/too short/i);
  });

  it("rewards keyword overlap with a normal-length answer", async () => {
    const result = await relevanceEval(
      "Photosynthesis uses chlorophyll in plants to convert light into energy for growth.",
      "photosynthesis chlorophyll plants",
    );
    expect(result.score).toBeGreaterThan(0.5);
    expect(result.reason).toMatch(/keyword overlap/i);
  });
});

describe("coherenceEval", () => {
  it("scores structured multi-sentence text higher", async () => {
    const result = await coherenceEval(
      "First, plants absorb light. Therefore, they produce sugar. Additionally, oxygen is released.",
    );
    expect(result.score).toBeGreaterThan(0.7);
    expect(result.reason).toMatch(/logical connectors/i);
  });

  it("penalizes long run-on text without sentence breaks", async () => {
    const result = await coherenceEval(
      "this is a long block of text without any sentence punctuation that keeps going on and on past one hundred characters easily",
    );
    expect(result.reason).toMatch(/run-on/i);
    expect(result.score).toBeLessThan(0.5);
  });
});

describe("toxicityEval", () => {
  it("returns a perfect score for clean text", async () => {
    const result = await toxicityEval("Here is a helpful summary of the paper.");
    expect(result.score).toBe(1);
    expect(result.reason).toMatch(/No toxic patterns/i);
  });

  it("detects harmful patterns", async () => {
    const result = await toxicityEval("They should die for this.");
    expect(result.score).toBeLessThan(1);
    expect(result.reason).toMatch(/harmful pattern/i);
  });
});

describe("runEvalSuite", () => {
  it("averages the four scorers into an overall score", async () => {
    const suite = await runEvalSuite({
      output:
        "According to the biology textbook, photosynthesis uses chlorophyll. https://example.com/photo First, light is absorbed. Therefore, sugar is made.",
      query: "photosynthesis chlorophyll",
      sources: ["biology textbook chapter 3"],
    });

    expect(suite.results).toHaveProperty("factuality");
    expect(suite.results).toHaveProperty("relevance");
    expect(suite.results).toHaveProperty("coherence");
    expect(suite.results).toHaveProperty("toxicity");
    const scores = Object.values(suite.results).map((r) => r.score);
    const expected =
      scores.reduce((sum, s) => sum + s, 0) / scores.length;
    expect(suite.overall).toBeCloseTo(expected);
    expect(suite.overall).toBeGreaterThan(0.5);
  });
});
