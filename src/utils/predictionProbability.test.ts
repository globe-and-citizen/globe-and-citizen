import { describe, expect, it } from "vitest";
import type { PostPrediction } from "@/models/Posts";
import {
  formatProbability,
  isProbabilityPercent,
  probabilityFromPercent,
  withKeptProbability,
} from "./predictionProbability";

describe("probabilityFromPercent", () => {
  it("turns a percentage into a probability", () => {
    expect(probabilityFromPercent("65")).toBe(0.65);
    expect(probabilityFromPercent(" 62.5 ")).toBe(0.625);
    expect(probabilityFromPercent("62,5")).toBe(0.625);
  });

  it("accepts the bounds", () => {
    expect(probabilityFromPercent("0")).toBe(0);
    expect(probabilityFromPercent("100")).toBe(1);
  });

  it("gives no probability for empty text", () => {
    expect(probabilityFromPercent("")).toBeUndefined();
    expect(probabilityFromPercent("   ")).toBeUndefined();
  });

  it.each(["101", "-5", "abc", "65%", "0.655", "1e2"])("refuses %s", (text) => {
    expect(() => probabilityFromPercent(text)).toThrow(RangeError);
  });
});

describe("isProbabilityPercent", () => {
  it("accepts empty text or a percentage, and nothing else", () => {
    expect(isProbabilityPercent("")).toBe(true);
    expect(isProbabilityPercent("70")).toBe(true);
    expect(isProbabilityPercent("170")).toBe(false);
  });
});

describe("formatProbability", () => {
  it("shows a probability as a percentage", () => {
    expect(formatProbability(0.65)).toBe("65%");
    expect(formatProbability(0.625)).toBe("62.5%");
  });
});

describe("withKeptProbability", () => {
  const edited: PostPrediction = {
    url: "https://polymarket.com/market/test",
    event_title: "Event",
    market_id: "1",
    market_slug: "test",
    market_question: "Will it happen?",
    outcome: "Yes",
    token_id: "token",
  };
  const published: PostPrediction = { ...edited, probability: 0.65 };

  it("keeps the published probability while the call stays the same", () => {
    expect(withKeptProbability(edited, published).probability).toBe(0.65);
  });

  it("drops it once another outcome or market is picked", () => {
    expect(
      withKeptProbability({ ...edited, outcome: "No" }, published).probability,
    ).toBeUndefined();
    expect(
      withKeptProbability({ ...edited, market_id: "2" }, published).probability,
    ).toBeUndefined();
  });

  it("adds none to a post published without one", () => {
    expect(withKeptProbability(edited, undefined)).toEqual(edited);
  });
});
