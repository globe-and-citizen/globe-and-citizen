import { describe, expect, it } from "vitest";
import fixtures from "./beta.fixtures.json";
import {
  analystBeta,
  betaCDF,
  PROBABILITY_ENDPOINT_EPSILON,
  densityPoints,
  simulateBeta,
  summarizeBeta,
} from "./beta";

describe("Beta numerical engine (SciPy 1.18.1 reference fixtures)", () => {
  for (const f of fixtures)
    it(`matches independent Beta(${f.alpha}, ${f.beta}) quantiles and CDF`, () => {
      const s = summarizeBeta(f.alpha, f.beta);
      expect(s.p05).toBeCloseTo(f.p05, 8);
      expect(s.p95).toBeCloseTo(f.p95, 8);
      expect(s.sd).toBeCloseTo(f.sd, 10);
      expect(betaCDF(s.mean, f.alpha, f.beta)).toBeCloseTo(f.cdfMean, 8);
      expect(
        densityPoints(s).every(
          ([x, y]) => x > 0 && x < 1 && Number.isFinite(y) && y >= 0,
        ),
      ).toBe(true);
    });
  it("maps the full certainty range logarithmically", () => {
    expect(analystBeta(0.5, 0)).toMatchObject({
      alpha: 1,
      beta: 1,
      shape: "Uniform",
    });
    expect(analystBeta(0.5, 0.5).concentration).toBeCloseTo(Math.sqrt(20000));
    expect(analystBeta(0.5, 1).concentration).toBe(10000);
    for (const [mean, certainty] of [
      [-0.01, 0.5],
      [1.01, 0.5],
      [NaN, 0.5],
      [Infinity, 0.5],
      [0.5, -1],
      [0.5, NaN],
    ])
      expect(() => analystBeta(mean, certainty)).toThrow();
  });
  for (const certainty of [0, 0.5, 1]) {
    for (const endpoint of [0, 1]) {
      it(`keeps the ${endpoint} endpoint finite at certainty ${certainty}`, () => {
        const result = analystBeta(endpoint, certainty);
        const expectedMean =
          endpoint === 0
            ? PROBABILITY_ENDPOINT_EPSILON
            : 1 - PROBABILITY_ENDPOINT_EPSILON;
        expect(result.mean).toBeCloseTo(expectedMean, 14);
        expect(result.mean).toBeGreaterThan(0);
        expect(result.mean).toBeLessThan(1);
        expect(result.alpha).toBeGreaterThan(0);
        expect(result.beta).toBeGreaterThan(0);
        expect(result.concentration).toBeCloseTo(2 * 5000 ** certainty);
        expect([result.sd, result.p05, result.p95].every(Number.isFinite)).toBe(
          true,
        );
        expect(result.p05).toBeGreaterThanOrEqual(0);
        expect(result.p95).toBeLessThanOrEqual(1);
        expect(result.p05).toBeLessThanOrEqual(result.p95);
        expect(densityPoints(result).every(([, y]) => Number.isFinite(y))).toBe(
          true,
        );
        const samples = simulateBeta(result.alpha, result.beta);
        expect(Object.values(samples).every(Number.isFinite)).toBe(true);
        expect(samples.mean).toBeGreaterThanOrEqual(0);
        expect(samples.mean).toBeLessThanOrEqual(1);
      });
    }
  }
  it("preserves interior estimates, including values outside the old 1–99% range", () => {
    for (const mean of [
      1e-9,
      1e-8,
      0.004547762576,
      0.995,
      0.99999999,
      1 - 1e-9,
    ]) {
      expect(analystBeta(mean, 0.5).mean).toBeCloseTo(mean, 14);
    }
    expect(() => summarizeBeta(0, 1)).toThrow();
    expect(() => summarizeBeta(1, 0)).toThrow();
  });
  it("produces reproducible samples consistent with exact statistics", () => {
    const exact = analystBeta(0.2, 0.3),
      draws = simulateBeta(exact.alpha, exact.beta);
    expect(draws).toEqual(simulateBeta(exact.alpha, exact.beta));
    expect(Math.abs(draws.mean - exact.mean)).toBeLessThan(
      (5 * exact.sd) / 100,
    );
    expect(Math.abs(draws.sd - exact.sd)).toBeLessThan(0.005);
    expect(Math.abs(draws.p05 - exact.p05)).toBeLessThan(0.01);
    expect(Math.abs(draws.p95 - exact.p95)).toBeLessThan(0.01);
    expect(
      Object.values(simulateBeta(0.00001, 0.00099)).every(Number.isFinite),
    ).toBe(true);
  });
});
