import type { PostPrediction } from "@/models/Posts";

/** What the publication form shows when the percentage it was given cannot be used. */
export const PROBABILITY_PERCENT_ERROR =
  "Enter a percentage from 0 to 100, or leave it empty";

const PERCENT_PATTERN = /^\d{1,3}(?:[.,]\d{1,2})?$/;

/**
 * The probability (0 to 1) of a percentage typed in the publication form, such as "65" or
 * "62,5". Empty text means the author gives none; anything else that is not a percentage
 * from 0 to 100 throws, so the form can refuse it.
 */
export function probabilityFromPercent(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  const percent = Number(trimmed.replace(",", "."));
  if (!PERCENT_PATTERN.test(trimmed) || percent > 100) {
    throw new RangeError(`${PROBABILITY_PERCENT_ERROR}: "${text}"`);
  }
  return Math.round(percent * 100) / 10_000;
}

export function isProbabilityPercent(text: string): boolean {
  try {
    probabilityFromPercent(text);
    return true;
  } catch {
    return false;
  }
}

/** 0.65 -> "65%", 0.625 -> "62.5%" */
export function formatProbability(probability: number): string {
  return `${Number((probability * 100).toFixed(2))}%`;
}

/**
 * The prediction to save when a post is edited: it keeps the probability the author published
 * while the market and outcome stay the same, and drops it once another one is picked.
 */
export function withKeptProbability(
  next: PostPrediction,
  previous: PostPrediction | undefined,
): PostPrediction {
  const isSameCall =
    previous?.market_id === next.market_id && previous.outcome === next.outcome;
  if (!isSameCall || previous.probability === undefined) return next;
  return { ...next, probability: previous.probability };
}
