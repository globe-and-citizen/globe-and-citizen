export interface BetaSummary {
  alpha: number;
  beta: number;
  concentration: number;
  mean: number;
  sd: number;
  p05: number;
  p95: number;
  shape: string;
}

// Lanczos log-gamma and continued-fraction regularized incomplete beta.
export function logGamma(z: number): number {
  const c = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6150291621406, 12.507343278686905, -0.13857109526572012,
    9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5)
    return (
      Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z)
    );
  z -= 1;
  let x = 0.9999999999998099;
  c.forEach((v, i) => {
    x += v / (z + i + 1);
  });
  const t = z + 7.5;
  return (
    0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x)
  );
}

function fraction(a: number, b: number, x: number): number {
  const floor = (v: number) => (Math.abs(v) < 1e-300 ? 1e-300 : v);
  let c = 1;
  let d = 1 / floor(1 - ((a + b) * x) / (a + 1));
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    let aa = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m));
    d = 1 / floor(1 + aa * d);
    c = floor(1 + aa / c);
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 / floor(1 + aa * d);
    c = floor(1 + aa / c);
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-13) return h;
  }
  throw new Error("Beta calculation did not converge");
}

export function betaCDF(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const factor = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log1p(-x),
  );
  const result =
    x < (a + 1) / (a + b + 2)
      ? (factor * fraction(a, b, x)) / a
      : 1 - (factor * fraction(b, a, 1 - x)) / b;
  return Math.max(0, Math.min(1, result));
}

export function betaQuantile(q: number, a: number, b: number): number {
  if (q <= 0) return 0;
  if (q >= 1) return 1;
  if (q > 0.5) return 1 - betaQuantile(1 - q, b, a);
  // Bisect in log-odds to resolve extreme tails, including alpha/beta < 1.
  let lo = -745,
    hi = 37;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    const x = 1 / (1 + Math.exp(-mid));
    if (betaCDF(x, a, b) < q) lo = mid;
    else hi = mid;
  }
  return 1 / (1 + Math.exp(-(lo + hi) / 2));
}

export function summarizeBeta(alpha: number, beta: number): BetaSummary {
  if (![alpha, beta].every((v) => Number.isFinite(v) && v > 0))
    throw new Error("Beta parameters must be positive");
  const concentration = alpha + beta;
  const mean = alpha / concentration;
  const shape =
    Math.abs(alpha - 1) < 1e-10 && Math.abs(beta - 1) < 1e-10
      ? "Uniform"
      : alpha < 1 && beta < 1
        ? "U-shaped (boundary peaks)"
        : alpha <= 1
          ? "L-shaped (peak at 0)"
          : beta <= 1
            ? "J-shaped (peak at 1)"
            : "Unimodal";
  return {
    alpha,
    beta,
    concentration,
    mean,
    sd: Math.sqrt((mean * (1 - mean)) / (concentration + 1)),
    p05: betaQuantile(0.05, alpha, beta),
    p95: betaQuantile(0.95, alpha, beta),
    shape,
  };
}

export const PROBABILITY_ENDPOINT_EPSILON = 1e-8;

export function analystBeta(mean: number, certainty: number): BetaSummary {
  if (
    !Number.isFinite(mean) ||
    mean < 0 ||
    mean > 1 ||
    !Number.isFinite(certainty) ||
    certainty < 0 ||
    certainty > 1
  )
    throw new Error("Use a point estimate and certainty of 0–100%");
  // Endpoints are valid UI choices; Beta parameters must remain strictly positive.
  // Preserve every interior estimate rather than rounding it to an endpoint floor.
  const effectiveMean =
    mean === 0
      ? PROBABILITY_ENDPOINT_EPSILON
      : mean === 1
        ? 1 - PROBABILITY_ENDPOINT_EPSILON
        : mean;
  const n = 2 * 5000 ** certainty;
  return summarizeBeta(effectiveMean * n, (1 - effectiveMean) * n);
}

export function densityPoints(s: BetaSummary): [number, number][] {
  const xs = new Set<number>();
  for (let i = 1; i < 400; i++) xs.add(i / 400);
  for (let i = 1; i < 100; i++) xs.add(betaQuantile(i / 100, s.alpha, s.beta));
  xs.add(s.mean);
  xs.add(s.p05);
  xs.add(s.p95);
  const norm =
    logGamma(s.alpha + s.beta) - logGamma(s.alpha) - logGamma(s.beta);
  return [...xs]
    .filter((x) => x >= 1e-6 && x <= 1 - 1e-6)
    .sort((a, b) => a - b)
    .map((x) => [
      x,
      Math.exp(
        norm + (s.alpha - 1) * Math.log(x) + (s.beta - 1) * Math.log1p(-x),
      ),
    ]);
}

export interface SimulationSummary {
  mean: number;
  sd: number;
  p05: number;
  p95: number;
}
export function simulateBeta(
  alpha: number,
  beta: number,
  count = 10000,
  seed = 42026,
): SimulationSummary {
  let state = seed >>> 0;
  const random = () => {
    let t = (state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const logSample = (shape: number): number => {
    if (shape < 1)
      return (
        logSample(shape + 1) +
        Math.log(Math.max(random(), Number.MIN_VALUE)) / shape
      );
    const d = shape - 1 / 3,
      c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x =
        Math.sqrt(-2 * Math.log(Math.max(random(), Number.MIN_VALUE))) *
        Math.cos(2 * Math.PI * random());
      const v = (1 + c * x) ** 3;
      if (v <= 0) continue;
      const u = random();
      if (
        u < 1 - 0.0331 * x ** 4 ||
        Math.log(u) < (x * x) / 2 + d * (1 - v + Math.log(v))
      )
        return Math.log(d * v);
    }
  };
  const draws = new Float64Array(count);
  let sum = 0;
  for (let i = 0; i < count; i++) {
    draws[i] = 1 / (1 + Math.exp(logSample(beta) - logSample(alpha)));
    sum += draws[i];
  }
  const mean = sum / count;
  const sd = Math.sqrt(draws.reduce((s, v) => s + (v - mean) ** 2, 0) / count);
  draws.sort();
  const quantile = (q: number) => {
    const p = (count - 1) * q,
      i = Math.floor(p);
    return draws[i] + (draws[Math.min(i + 1, count - 1)] - draws[i]) * (p - i);
  };
  return { mean, sd, p05: quantile(0.05), p95: quantile(0.95) };
}
