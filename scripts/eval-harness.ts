import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { DATASET_100, BenchmarkDomain, BenchmarkFunctionCase, DefectCategory } from '../benchmarks/dataset-100.js';
import { scoreFunctionRisk } from '../src/risk-scorer.js';
import { generateOracleProbes } from '../src/oracle-probe.js';

const RISK_THRESHOLD = Number(process.env.GITSPAR_THRESHOLD ?? 40);

interface ConfusionMetrics {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  accuracy: number;
}

interface PerFunctionResult {
  id: string;
  name: string;
  domain: BenchmarkDomain;
  hasDefect: boolean;
  defectCategory: DefectCategory;
  riskScore: number;
  riskBreakdown: {
    boundaryOperators: number;
    sensitiveKeywords: number;
    branchingComplexity: number;
    missingJsDoc: number;
  };
  riskReasons: string[];
  gitsparFlagged: boolean;
  gitsparCorrect: boolean;
  baselineFlagged: boolean;
  baselineCorrect: boolean;
  probeCount: number;
  probeTriggeredRuntimeError: boolean;
  probeObservedFloatDrift: boolean;
  probeExecutedOk: boolean;
  probeError: string | null;
  riskLatencyMs: number;
  probeLatencyMs: number;
  totalLatencyMs: number;
  probes: {
    probeId: string;
    category: string;
    inputArgs: unknown[];
    actualOutput: unknown;
    error: string | null;
    executionMs: number;
  }[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const raw = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  return Math.round(raw * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function computeConfusion(preds: { actual: boolean; predicted: boolean }[]): ConfusionMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const row of preds) {
    if (row.actual && row.predicted) tp++;
    else if (!row.actual && row.predicted) fp++;
    else if (!row.actual && !row.predicted) tn++;
    else fn++;
  }

  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  const fpr = fp + tn === 0 ? 0 : fp / (fp + tn);
  const accuracy = preds.length === 0 ? 0 : (tp + tn) / preds.length;

  return {
    tp,
    fp,
    tn,
    fn,
    precision: round4(precision),
    recall: round4(recall),
    f1: round4(f1),
    fpr: round4(fpr),
    accuracy: round4(accuracy),
  };
}

/**
 * Deterministic offline simulation of a naive single-pass LLM self-review baseline
 * ("Does this function look correct?").
 *
 * Explicitly NOT a live API call — modeled deterministically so results are 100% reproducible:
 * - Trusts functions that look well-documented (contain JSDoc `/**`).
 * - Flags obvious non-null assertion crashes (`!.`) when no branch guard exists.
 * - Flags explicit `Promise.race` or unawaited `void Promise.resolve`.
 * - Misses subtle off-by-one boundary operators (`>` vs `>=`, `<` vs `<=`),
 *   floating-point penny drift, and missing role checks on clean-looking code.
 */
function simulateNaiveLlmSelfReview(fnCase: BenchmarkFunctionCase): boolean {
  const code = fnCase.code;

  // Complacency bias: well-formatted JSDoc functions receive LGTM
  if (code.includes('/**')) {
    return false;
  }

  // Spots obvious unguarded non-null dereferences lacking an `if` guard
  if (code.includes('!.') && !/\bif\s*\(/.test(code)) {
    return true;
  }

  // Spots obvious unawaited void promise calls
  if (code.includes('void Promise.') || code.includes('Promise.race(')) {
    return true;
  }

  // Spots negative array indexing crash `[arr.length - 1]`
  if (code.includes('.length - 1]')) {
    return true;
  }

  return false;
}

/**
 * Exact log-factorial helper for numerically stable binomial tail probabilities.
 */
function logFactorial(n: number): number {
  let sum = 0;
  for (let i = 2; i <= n; i++) sum += Math.log(i);
  return sum;
}

/**
 * Complementary error function approximation (Abramowitz & Stegun 7.1.26) for 1-df chi-square p-value.
 */
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t *
                              (-1.13520398 +
                                t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))
    );
  return x >= 0 ? r : 2 - r;
}

function computeMcNemarTest(
  results: PerFunctionResult[]
): {
  aBothCorrect: number;
  bGitsparOnlyCorrect: number;
  cBaselineOnlyCorrect: number;
  dBothWrong: number;
  chiSquareCorrected: number;
  asymptoticPValue: number;
  exactBinomialPValue: number;
} {
  let a = 0;
  let b = 0;
  let c = 0;
  let d = 0;

  for (const r of results) {
    if (r.gitsparCorrect && r.baselineCorrect) a++;
    else if (r.gitsparCorrect && !r.baselineCorrect) b++;
    else if (!r.gitsparCorrect && r.baselineCorrect) c++;
    else d++;
  }

  const n = b + c;
  if (n === 0) {
    return {
      aBothCorrect: a,
      bGitsparOnlyCorrect: b,
      cBaselineOnlyCorrect: c,
      dBothWrong: d,
      chiSquareCorrected: 0,
      asymptoticPValue: 1,
      exactBinomialPValue: 1,
    };
  }

  // Edwards continuity-corrected McNemar chi-square (df = 1)
  const diff = Math.max(0, Math.abs(b - c) - 1);
  const chiSq = (diff * diff) / n;
  const asymptoticP = erfc(Math.sqrt(chiSq / 2));

  // Exact two-sided binomial p-value under H0: p = 0.5
  const kMin = Math.min(b, c);
  const logN = logFactorial(n);
  let tail = 0;
  for (let k = 0; k <= kMin; k++) {
    const logProb = logN - logFactorial(k) - logFactorial(n - k) - n * Math.LN2;
    tail += Math.exp(logProb);
  }
  const exactP = Math.min(1, 2 * tail);

  return {
    aBothCorrect: a,
    bGitsparOnlyCorrect: b,
    cBaselineOnlyCorrect: c,
    dBothWrong: d,
    chiSquareCorrected: Math.round(chiSq * 1000) / 1000,
    asymptoticPValue: asymptoticP,
    exactBinomialPValue: exactP,
  };
}

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function validateDataset(dataset: BenchmarkFunctionCase[]): void {
  if (dataset.length !== 100) {
    throw new Error(`Expected 100 functions in DATASET_100, found ${dataset.length}`);
  }
  const defectCount = dataset.filter((d) => d.hasDefect).length;
  const cleanCount = dataset.filter((d) => !d.hasDefect).length;
  if (defectCount !== 60 || cleanCount !== 40) {
    throw new Error(`Expected 60 defective / 40 clean, found ${defectCount} / ${cleanCount}`);
  }
  const domains: BenchmarkDomain[] = ['fintech_billing', 'auth_permissions', 'state_async', 'ui_formatting'];
  for (const domain of domains) {
    const count = dataset.filter((d) => d.domain === domain).length;
    if (count !== 25) {
      throw new Error(`Expected 25 functions in domain ${domain}, found ${count}`);
    }
  }
}

async function runHarness(): Promise<void> {
  validateDataset(DATASET_100);

  const startedAt = new Date().toISOString();
  const wallStart = performance.now();
  const results: PerFunctionResult[] = [];

  for (const fnCase of DATASET_100) {
    // 1. Risk Scorer evaluation
    const tRiskStart = performance.now();
    const risk = scoreFunctionRisk(fnCase.code, fnCase.name);
    const riskLatencyMs = Math.round((performance.now() - tRiskStart) * 100) / 100;

    // 2. JiT-Oracle probe synthesis & execution
    const tProbeStart = performance.now();
    let probeCount = 0;
    let probeTriggeredRuntimeError = false;
    let probeObservedFloatDrift = false;
    let probeExecutedOk = true;
    let probeError: string | null = null;
    let probeRecords: PerFunctionResult['probes'] = [];

    try {
      const probeResult = await generateOracleProbes(fnCase.code, fnCase.name, { execute: true });
      probeCount = probeResult.probes.length;
      probeRecords = probeResult.probes.map((p) => {
        if (p.error) probeTriggeredRuntimeError = true;
        if (typeof p.actualOutput === 'number' && Number.isFinite(p.actualOutput)) {
          const rounded2 = Math.round(p.actualOutput * 100) / 100;
          if (Math.abs(p.actualOutput - rounded2) > 1e-9) {
            probeObservedFloatDrift = true;
          }
        }
        return {
          probeId: p.probeId,
          category: p.category,
          inputArgs: p.inputArgs,
          actualOutput: p.actualOutput,
          error: p.error ?? null,
          executionMs: p.executionMs,
        };
      });
    } catch (err: unknown) {
      probeExecutedOk = false;
      probeError = (err as Error).message || String(err);
    }

    const probeLatencyMs = Math.round((performance.now() - tProbeStart) * 100) / 100;
    const totalLatencyMs = Math.round((riskLatencyMs + probeLatencyMs) * 100) / 100;

    const gitsparFlagged = risk.riskScore >= RISK_THRESHOLD;
    const baselineFlagged = simulateNaiveLlmSelfReview(fnCase);

    results.push({
      id: fnCase.id,
      name: fnCase.name,
      domain: fnCase.domain,
      hasDefect: fnCase.hasDefect,
      defectCategory: fnCase.defectCategory,
      riskScore: risk.riskScore,
      riskBreakdown: risk.breakdown,
      riskReasons: risk.reasons,
      gitsparFlagged,
      gitsparCorrect: gitsparFlagged === fnCase.hasDefect,
      baselineFlagged,
      baselineCorrect: baselineFlagged === fnCase.hasDefect,
      probeCount,
      probeTriggeredRuntimeError,
      probeObservedFloatDrift,
      probeExecutedOk,
      probeError,
      riskLatencyMs,
      probeLatencyMs,
      totalLatencyMs,
      probes: probeRecords,
    });
  }

  const totalWallMs = Math.round((performance.now() - wallStart) * 100) / 100;

  // Metrics
  const gitsparMetrics = computeConfusion(
    results.map((r) => ({ actual: r.hasDefect, predicted: r.gitsparFlagged }))
  );
  const baselineMetrics = computeConfusion(
    results.map((r) => ({ actual: r.hasDefect, predicted: r.baselineFlagged }))
  );
  const mcnemar = computeMcNemarTest(results);

  const medianRiskLatencyMs = median(results.map((r) => r.riskLatencyMs));
  const medianProbeLatencyMs = median(results.map((r) => r.probeLatencyMs));
  const medianTotalLatencyMs = median(results.map((r) => r.totalLatencyMs));

  const probesOkCount = results.filter((r) => r.probeExecutedOk).length;
  const defectiveWithProbeSignal = results.filter(
    (r) => r.hasDefect && (r.probeTriggeredRuntimeError || r.probeObservedFloatDrift)
  ).length;
  const defectiveWithRuntimeError = results.filter((r) => r.hasDefect && r.probeTriggeredRuntimeError).length;
  const defectiveWithFloatDrift = results.filter((r) => r.hasDefect && r.probeObservedFloatDrift).length;

  // Per-domain breakdown
  const domains: BenchmarkDomain[] = ['fintech_billing', 'auth_permissions', 'state_async', 'ui_formatting'];
  const domainSummary = domains.map((domain) => {
    const subset = results.filter((r) => r.domain === domain);
    const metrics = computeConfusion(subset.map((r) => ({ actual: r.hasDefect, predicted: r.gitsparFlagged })));
    return {
      domain,
      total: subset.length,
      defective: subset.filter((r) => r.hasDefect).length,
      clean: subset.filter((r) => !r.hasDefect).length,
      ...metrics,
    };
  });

  // Per-defect-category recall
  const categories: DefectCategory[] = [
    'off_by_one_boundary',
    'floating_point_penny_drift',
    'nullish_crash',
    'unhandled_promise_race',
    'missing_role_guard',
  ];
  const categorySummary = categories.map((cat) => {
    const subset = results.filter((r) => r.defectCategory === cat);
    const caught = subset.filter((r) => r.gitsparFlagged).length;
    const baseCaught = subset.filter((r) => r.baselineFlagged).length;
    return {
      category: cat,
      total: subset.length,
      gitsparCaught: caught,
      gitsparRecall: subset.length === 0 ? 0 : round4(caught / subset.length),
      baselineCaught: baseCaught,
      baselineRecall: subset.length === 0 ? 0 : round4(baseCaught / subset.length),
    };
  });

  // Export artifacts
  const outputDir = resolve(process.cwd(), 'benchmarks/results');
  mkdirSync(outputDir, { recursive: true });

  const jsonPath = resolve(outputDir, 'eval-100.json');
  const csvPath = resolve(outputDir, 'eval-100.csv');

  const payload = {
    meta: {
      startedAt,
      nodeVersion: process.version,
      platform: process.platform,
      riskThreshold: RISK_THRESHOLD,
      datasetSize: results.length,
      defectiveCount: 60,
      cleanControlCount: 40,
      totalWallMs,
      baselineNote:
        'Deterministic offline simulation of a naive single-pass LLM self-review heuristic (no external paid API calls).',
    },
    summary: {
      gitsparRiskGate: gitsparMetrics,
      simulatedNaiveBaseline: baselineMetrics,
      mcnemarTest: mcnemar,
      latencyMs: {
        medianRiskScorer: medianRiskLatencyMs,
        medianOracleProbe: medianProbeLatencyMs,
        medianTotalPerFunction: medianTotalLatencyMs,
      },
      oracleProbes: {
        functionsSynthesizedAndExecuted: probesOkCount,
        totalProbesExecuted: results.reduce((sum, r) => sum + r.probeCount, 0),
        defectiveTriggeringRuntimeError: defectiveWithRuntimeError,
        defectiveObservingFloatDrift: defectiveWithFloatDrift,
        defectiveWithDirectAnomalySignal: defectiveWithProbeSignal,
      },
      byDomain: domainSummary,
      byDefectCategory: categorySummary,
    },
    results,
  };

  writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf-8');

  const csvHeader = [
    'id',
    'name',
    'domain',
    'hasDefect',
    'defectCategory',
    'riskScore',
    'gitsparFlagged',
    'gitsparCorrect',
    'baselineFlagged',
    'baselineCorrect',
    'probeCount',
    'probeExecutedOk',
    'probeTriggeredRuntimeError',
    'probeObservedFloatDrift',
    'riskLatencyMs',
    'probeLatencyMs',
    'totalLatencyMs',
  ].join(',');

  const csvRows = results.map((r) =>
    [
      r.id,
      r.name,
      r.domain,
      r.hasDefect,
      r.defectCategory,
      r.riskScore,
      r.gitsparFlagged,
      r.gitsparCorrect,
      r.baselineFlagged,
      r.baselineCorrect,
      r.probeCount,
      r.probeExecutedOk,
      r.probeTriggeredRuntimeError,
      r.probeObservedFloatDrift,
      r.riskLatencyMs,
      r.probeLatencyMs,
      r.totalLatencyMs,
    ]
      .map(escapeCsv)
      .join(',')
  );

  writeFileSync(csvPath, [csvHeader, ...csvRows].join('\n') + '\n', 'utf-8');

  // Print clean summary report
  console.log('\n=== GitSpar 100-Function Reproducible Benchmark ===');
  console.log(`Threshold: riskScore >= ${RISK_THRESHOLD} | Functions: ${results.length} (60 defective, 40 clean controls)`);
  console.log(`Node: ${process.version} | Platform: ${process.platform} | Wall time: ${totalWallMs} ms\n`);

  console.log('--- Classification Summary ---');
  console.log(
    `Metric                     | GitSpar (AST >= ${RISK_THRESHOLD}) | Naive Baseline (sim.)`
  );
  console.log('---------------------------+--------------------+----------------------');
  console.log(`True Positives (TP)        | ${String(gitsparMetrics.tp).padEnd(18)} | ${baselineMetrics.tp}`);
  console.log(`False Positives (FP)       | ${String(gitsparMetrics.fp).padEnd(18)} | ${baselineMetrics.fp}`);
  console.log(`True Negatives (TN)        | ${String(gitsparMetrics.tn).padEnd(18)} | ${baselineMetrics.tn}`);
  console.log(`False Negatives (FN)       | ${String(gitsparMetrics.fn).padEnd(18)} | ${baselineMetrics.fn}`);
  console.log(`Precision                  | ${(gitsparMetrics.precision * 100).toFixed(2).padEnd(17)}% | ${(baselineMetrics.precision * 100).toFixed(2)}%`);
  console.log(`Recall                     | ${(gitsparMetrics.recall * 100).toFixed(2).padEnd(17)}% | ${(baselineMetrics.recall * 100).toFixed(2)}%`);
  console.log(`F1 Score                   | ${(gitsparMetrics.f1 * 100).toFixed(2).padEnd(17)}% | ${(baselineMetrics.f1 * 100).toFixed(2)}%`);
  console.log(`False Positive Rate (FPR)  | ${(gitsparMetrics.fpr * 100).toFixed(2).padEnd(17)}% | ${(baselineMetrics.fpr * 100).toFixed(2)}%`);
  console.log(`Accuracy                   | ${(gitsparMetrics.accuracy * 100).toFixed(2).padEnd(17)}% | ${(baselineMetrics.accuracy * 100).toFixed(2)}%`);

  console.log('\n--- Latency (Median per Function) ---');
  console.log(`Risk Scorer (ts-morph AST) : ${medianRiskLatencyMs} ms`);
  console.log(`JiT-Oracle Probe Exec      : ${medianProbeLatencyMs} ms`);
  console.log(`Total per Function         : ${medianTotalLatencyMs} ms`);

  console.log('\n--- McNemar\'s Test (GitSpar vs. Simulated Naive Baseline) ---');
  console.log(`Both Correct (a)           : ${mcnemar.aBothCorrect}`);
  console.log(`GitSpar Only Correct (b)   : ${mcnemar.bGitsparOnlyCorrect}`);
  console.log(`Baseline Only Correct (c)  : ${mcnemar.cBaselineOnlyCorrect}`);
  console.log(`Both Wrong (d)             : ${mcnemar.dBothWrong}`);
  console.log(`Chi-Square (corrected)     : ${mcnemar.chiSquareCorrected}`);
  console.log(`Asymptotic p-value         : ${mcnemar.asymptoticPValue.toExponential(4)}`);
  console.log(`Exact Binomial p-value     : ${mcnemar.exactBinomialPValue.toExponential(4)}`);

  console.log('\n--- JiT-Oracle Probe Execution Telemetry ---');
  console.log(`Functions Executed OK      : ${probesOkCount} / ${results.length}`);
  console.log(`Total Probes Run           : ${payload.summary.oracleProbes.totalProbesExecuted}`);
  console.log(`Defects w/ Runtime Error   : ${defectiveWithRuntimeError} / 60`);
  console.log(`Defects w/ Float Drift     : ${defectiveWithFloatDrift} / 60`);
  console.log(`Defects w/ Direct Signal   : ${defectiveWithProbeSignal} / 60`);

  console.log('\n--- Per-Domain Breakdown (GitSpar Risk Gate) ---');
  for (const d of domainSummary) {
    console.log(
      `${d.domain.padEnd(18)} | TP=${d.tp} FP=${d.fp} TN=${d.tn} FN=${d.fn} | P=${(d.precision * 100).toFixed(1)}% R=${(d.recall * 100).toFixed(1)}% FPR=${(d.fpr * 100).toFixed(1)}%`
    );
  }

  console.log('\n--- Per-Defect-Category Recall ---');
  for (const c of categorySummary) {
    console.log(
      `${c.category.padEnd(28)} | GitSpar: ${c.gitsparCaught}/${c.total} (${(c.gitsparRecall * 100).toFixed(1)}%) | Baseline: ${c.baselineCaught}/${c.total} (${(c.baselineRecall * 100).toFixed(1)}%)`
    );
  }

  console.log(`\nExported JSON: ${jsonPath}`);
  console.log(`Exported CSV : ${csvPath}\n`);
}

runHarness().catch((err) => {
  console.error('Eval harness failed:', err);
  process.exit(1);
});
