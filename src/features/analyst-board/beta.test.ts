import { describe, expect, it } from "vitest";
import fixtures from "./beta.fixtures.json";
import {
  analystBeta,
  betaCDF,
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
      [0, 0.5],
      [1, 0.5],
      [0.5, -1],
      [0.5, NaN],
    ])
      expect(() => analystBeta(mean, certainty)).toThrow();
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
