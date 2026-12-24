/** Classical tests for the numbers drawer. Checked against stats_summary.json in tests/. */

function logGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953]
  let y = x
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5)
  let sum = 1.000000000190015
  for (const k of c) sum += k / ++y
  return -t + Math.log((2.5066282746310005 * sum) / x)
}

/** Regularised incomplete beta, by continued fraction. */
function betaInc(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x > (a + 1) / (a + b + 2)) return 1 - betaInc(1 - x, b, a)
  const front = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)) / a
  let f = 1, c = 1, d = 0
  for (let i = 0; i <= 300; i++) {
    const m = Math.floor(i / 2)
    const num = i === 0 ? 1
      : i % 2 === 0 ? (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m))
        : (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))
    d = 1 + num * d
    d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d)
    c = 1 + num / c
    if (Math.abs(c) < 1e-30) c = 1e-30
    f *= c * d
    if (Math.abs(1 - c * d) < 1e-12) break
  }
  return front * (f - 1)
}

export const tTwoSided = (t: number, df: number): number => betaInc(df / (df + t * t), df / 2, 0.5)

function tQuantile(df: number, tail: number): number {
  let lo = 0, hi = 100
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (tTwoSided(mid, df) > tail) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function normalTwoSided(z: number): number {
  // Complementary error function, relative error below 1.2e-7 everywhere.
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.5 * x)
  return t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
    t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))))
}

export interface Inference {
  n: number; meanDiff: number; sd: number; t: number; tP: number; ci: [number, number]; dz: number; wilcoxonP: number; signP: number
}

export function infer(diffs: readonly number[]): Inference {
  const n = diffs.length
  const meanDiff = diffs.reduce((a, b) => a + b, 0) / n
  const sd = Math.sqrt(diffs.reduce((a, b) => a + (b - meanDiff) ** 2, 0) / (n - 1))
  const se = sd / Math.sqrt(n)
  const t = meanDiff / se
  const half = tQuantile(n - 1, 0.05) * se

  const nonzero = diffs.filter((d) => Math.abs(d) > 1e-9)
  const m = nonzero.length
  const up = nonzero.filter((d) => d > 0).length
  let tail = 0, choose = 1
  for (let k = 0; k <= Math.min(up, m - up); k++) {
    tail += choose
    choose = (choose * (m - k)) / (k + 1)
  }
  const signP = Math.min(1, 2 * tail * 2 ** -m)

  // Wilcoxon signed-rank, normal approximation with tie correction.
  const sorted = [...nonzero].sort((a, b) => Math.abs(a) - Math.abs(b))
  let w = 0, ties = 0
  for (let i = 0; i < m;) {
    let j = i
    while (j < m && Math.abs(Math.abs(sorted[j] ?? 0) - Math.abs(sorted[i] ?? 0)) < 1e-9) j++
    const size = j - i
    ties += size ** 3 - size
    for (let k = i; k < j; k++) if ((sorted[k] ?? 0) > 0) w += (i + j + 1) / 2
    i = j
  }
  const variance = (m * (m + 1) * (2 * m + 1)) / 24 - ties / 48
  const wilcoxonP = normalTwoSided((w - (m * (m + 1)) / 4) / Math.sqrt(variance))
  return { n, meanDiff, sd, t, tP: tTwoSided(t, n - 1), ci: [meanDiff - half, meanDiff + half], dz: meanDiff / sd, wilcoxonP, signP }
}
