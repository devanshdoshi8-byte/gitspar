export type ProbeCategory =
  | 'boundary_threshold'
  | 'zero_empty_nullish'
  | 'floating_point_precision'
  | 'concurrency_async';

export interface ExecutedProbe {
  probeId: string;
  category: ProbeCategory;
  categoryLabel: string;
  description: string;
  inputArgs: unknown[];
  inputArgsJson: string;
  actualOutput: unknown;
  actualOutputJson: string;
  isFloatOutput: boolean;
  executionMs: number;
  compileError?: string;
}

export type ContractVerdict = 'INTENDED' | 'DEFECT';

export interface HumanVerdictDecision {
  probe: ExecutedProbe;
  verdict: ContractVerdict;
  expectedOutput?: unknown;
  intentNote?: string;
}

export interface ContractCompilationOptions {
  functionName: string;
  sourceFilePath: string;
  decisions: HumanVerdictDecision[];
  timestamp?: string;
}

function cleanTypedParams(rawParams: string): string {
  return rawParams
    .split(',')
    .map((param) => {
      const trimmed = param.trim();
      if (!trimmed) return '';
      const eqIdx = trimmed.indexOf('=');
      const defaultPart = eqIdx >= 0 ? ` ${trimmed.slice(eqIdx).trim()}` : '';
      const head = eqIdx >= 0 ? trimmed.slice(0, eqIdx).trim() : trimmed;
      const colonIdx = head.indexOf(':');
      const nameOnly = (colonIdx >= 0 ? head.slice(0, colonIdx) : head).replace(/\?$/, '').trim();
      return `${nameOnly}${defaultPart}`;
    })
    .filter(Boolean)
    .join(', ');
}

/**
 * Strips common TypeScript type annotations so pure functions can execute in the browser sandbox.
 */
export function stripBasicTsTypes(code: string): string {
  let out = code.replace(/export\s+(default\s+)?/g, '');
  // Strip parameter & return type annotations on function declarations (including multiline signatures)
  out = out.replace(
    /function(\s+[a-zA-Z0-9_$]+\s*)\(([\s\S]*?)\)\s*(?::\s*[^{=]+)?\s*\{/g,
    (_full, namePart: string, rawParams: string) => {
      return `function${namePart}(${cleanTypedParams(rawParams)}) {`;
    }
  );
  // Strip parameter & return type annotations on arrow function declarations
  out = out.replace(
    /\b(const|let|var)(\s+[a-zA-Z0-9_$]+\s*=\s*(?:async\s*)?)\(([\s\S]*?)\)\s*(?::\s*[^=>{]+)?\s*=>/g,
    (_full, kw: string, mid: string, rawParams: string) => {
      return `${kw}${mid}(${cleanTypedParams(rawParams)}) =>`;
    }
  );
  // Strip variable declaration type annotations: let x: number = 0 -> let x = 0
  out = out.replace(/\b(const|let|var)\s+([a-zA-Z0-9_$]+)\s*:\s*[^=;\n]+=/g, '$1 $2 =');
  // Strip simple `as Type` assertions
  out = out.replace(/\bas\s+(?:any|unknown|number|string|boolean|const|never)\b/g, '');
  return out;
}

interface ClientParamSpec {
  name: string;
  type: 'number' | 'boolean' | 'string' | 'unknown';
}

function parseClientParamSpecs(code: string, functionName: string): ClientParamSpec[] {
  const escaped = functionName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match =
    code.match(new RegExp(`function\\s+${escaped}\\s*\\(([\\s\\S]*?)\\)`)) ||
    code.match(new RegExp(`(?:const|let|var)\\s+${escaped}\\s*=\\s*(?:async\\s*)?\\(([\\s\\S]*?)\\)\\s*(?::[^=>]+)?=>`));
  if (!match) return [];
  return match[1]
    .split(',')
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      const [headPart] = raw.split('=');
      const [namePart, typePart = ''] = headPart.split(':');
      const name = namePart.replace(/\?$/, '').trim();
      const lowerType = typePart.trim().toLowerCase();
      const lowerName = name.toLowerCase();
      let type: ClientParamSpec['type'] = 'unknown';
      if (lowerType.includes('boolean') || (!lowerType && /^(is|has|can|should)|flag|enabled/.test(lowerName))) {
        type = 'boolean';
      } else if (lowerType.includes('string')) {
        type = 'string';
      } else if (
        lowerType.includes('number') ||
        (!lowerType && /total|age|count|limit|amount|qty|ms|score|price|rate/.test(lowerName))
      ) {
        type = 'number';
      }
      return { name, type };
    });
}

function extractBoundaryNumbers(code: string): number[] {
  const found: number[] = [];
  const regex = /(?:>=|<=|===|!==|>|<)\s*(-?\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(code)) !== null) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val > 0 && !found.includes(val)) {
      found.push(val);
    }
  }
  return found;
}

/**
 * Client-side probe synthesizer for the interactive demo.
 * Evaluates pure TypeScript/JavaScript functions in the browser sandbox.
 */
export function synthesizeClientProbes(
  code: string,
  functionName: string = 'calculateTierDiscount'
): ExecutedProbe[] {
  let fnRunner: ((...args: unknown[]) => unknown) | null = null;
  let compileError: string | undefined;
  try {
    const cleanCode = stripBasicTsTypes(code);
    const wrappedCode = `${cleanCode}\nreturn typeof ${functionName} === 'function' ? ${functionName} : null;`;
    const fnBuilder = new Function(wrappedCode);
    fnRunner = fnBuilder();
    if (!fnRunner) {
      compileError = `Function "${functionName}" not found in snippet.`;
    }
  } catch (err) {
    compileError = err instanceof Error ? err.message : 'Unable to compile snippet in browser sandbox.';
  }

  let probeConfigs: {
    id: string;
    category: ProbeCategory;
    categoryLabel: string;
    description: string;
    args: unknown[];
    fallbackOutput: unknown;
  }[];

  if (functionName === 'calculateTierDiscount') {
    probeConfigs = [
      {
        id: 'PROBE-1',
        category: 'boundary_threshold',
        categoryLabel: 'Exact Boundary Threshold',
        description: 'Tests exact threshold boundary (orderTotal = 100) where volume discount kicks in.',
        args: [100, false],
        fallbackOutput: 90,
      },
      {
        id: 'PROBE-2',
        category: 'zero_empty_nullish',
        categoryLabel: 'Zero / Empty Baseline Guard',
        description: 'Tests lower boundary minimum (orderTotal = 0) to ensure negative/zero guard passes.',
        args: [0, false],
        fallbackOutput: 0,
      },
      {
        id: 'PROBE-3',
        category: 'floating_point_precision',
        categoryLabel: 'Floating-Point / Penny Rounding',
        description: 'Fractional rate calculation on 101 * 0.8 producing IEEE-754 precision artifact (80.80000000000001).',
        args: [101, true],
        fallbackOutput: 80.8,
      },
    ];
  } else {
    const params = parseClientParamSpecs(code, functionName);
    const boundaries = extractBoundaryNumbers(code);
    const primaryBoundary = boundaries[0] ?? 100;
    const isComparisonPair =
      params.length === 2 &&
      params[0].type === 'number' &&
      params[1].type === 'number' &&
      boundaries.length === 0;

    const buildArgs = (mode: 'boundary' | 'zero' | 'above'): unknown[] => {
      if (params.length === 0) return [primaryBoundary];
      let firstNumUsed = false;
      return params.map((p, idx) => {
        if (p.type === 'boolean') {
          return mode === 'above';
        }
        if (p.type === 'string') {
          return mode === 'zero' ? '' : 'sample';
        }
        if (p.type === 'number' || p.type === 'unknown') {
          if (isComparisonPair) {
            if (idx === 0) {
              return mode === 'zero' ? 0 : mode === 'above' ? primaryBoundary + 1 : primaryBoundary;
            }
            return primaryBoundary;
          }
          if (!firstNumUsed) {
            firstNumUsed = true;
            return mode === 'zero' ? 0 : mode === 'above' ? primaryBoundary + 1 : primaryBoundary;
          }
          return mode === 'zero' ? 0 : mode === 'above' ? 3 : 2;
        }
        return null;
      });
    };

    const boundaryArgs = buildArgs('boundary');
    const zeroArgs = buildArgs('zero');
    const aboveArgs = buildArgs('above');
    const firstParamName = params[0]?.name || 'input';

    probeConfigs = [
      {
        id: 'PROBE-1',
        category: 'boundary_threshold',
        categoryLabel: 'Exact Boundary Threshold',
        description: `Tests exact threshold boundary (${firstParamName} = ${JSON.stringify(boundaryArgs[0])}) for ${functionName}().`,
        args: boundaryArgs,
        fallbackOutput: null,
      },
      {
        id: 'PROBE-2',
        category: 'zero_empty_nullish',
        categoryLabel: 'Zero / Empty Baseline Guard',
        description: `Tests lower baseline (${firstParamName} = ${JSON.stringify(zeroArgs[0])}) to verify zero/empty guard behavior.`,
        args: zeroArgs,
        fallbackOutput: null,
      },
      {
        id: 'PROBE-3',
        category: 'boundary_threshold',
        categoryLabel: 'Above Boundary Threshold',
        description: `Tests value immediately above boundary (${firstParamName} = ${JSON.stringify(aboveArgs[0])}) with active flags.`,
        args: aboveArgs,
        fallbackOutput: null,
      },
    ];
  }

  return probeConfigs.map((cfg) => {
    let actualOutput = cfg.fallbackOutput;
    let executionMs = 0.5;

    if (fnRunner) {
      const t0 = performance.now();
      try {
        actualOutput = fnRunner(...cfg.args);
      } catch (err) {
        console.error('Execution error in probe:', err);
      }
      executionMs = Math.round((performance.now() - t0) * 100) / 100;
    }

    const isFloat = typeof actualOutput === 'number' && !Number.isInteger(actualOutput);
    const hasIeeeDrift =
      isFloat &&
      typeof actualOutput === 'number' &&
      Math.abs(actualOutput - Number(actualOutput.toFixed(4))) > 0;
    const actualOutputJson =
      typeof actualOutput === 'number'
        ? hasIeeeDrift
          ? String(actualOutput)
          : Number(actualOutput.toFixed(4)).toString()
        : JSON.stringify(actualOutput);

    const isDynamicFloatProbe = functionName !== 'calculateTierDiscount' && cfg.id === 'PROBE-3' && isFloat;

    return {
      probeId: cfg.id,
      category: isDynamicFloatProbe ? 'floating_point_precision' : cfg.category,
      categoryLabel: isDynamicFloatProbe ? 'Floating-Point Precision' : cfg.categoryLabel,
      description: cfg.description,
      inputArgs: cfg.args,
      inputArgsJson: JSON.stringify(cfg.args),
      actualOutput,
      actualOutputJson,
      isFloatOutput: isFloat,
      executionMs,
      compileError,
    };
  });
}

/**
 * Coerces string-encoded numeric, boolean, null, or JSON expectations into typed values.
 */
export function parseExpectedValue(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  if (trimmed === '') {
    return value;
  }
  if (trimmed === 'true') {
    return true;
  }
  if (trimmed === 'false') {
    return false;
  }
  if (trimmed === 'null') {
    return null;
  }

  const asNumber = Number(trimmed);
  if (Number.isFinite(asNumber)) {
    return asNumber === 0 ? 0 : asNumber;
  }

  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }

  return value;
}

/**
 * Extracts the extensionless base filename from a POSIX or Windows path or URL.
 */
export function getSourceBaseName(sourceFilePath: string): string {
  const file = sourceFilePath.split(/[\\/]/).pop() || sourceFilePath;
  return file.replace(/\.(?:[cm]?tsx?|[cm]?jsx?)$/, '') || 'module';
}

function getDefectTodoLabel(category: ProbeCategory | string): string {
  switch (category) {
    case 'floating_point_precision':
      return 'TODO: fix floating-point rounding';
    case 'zero_empty_nullish':
      return 'TODO: fix zero/empty guard';
    case 'boundary_threshold':
      return 'TODO: fix boundary threshold';
    case 'concurrency_async':
      return 'TODO: fix concurrency/async handling';
    default:
      return `TODO: fix ${String(category).replace(/_/g, ' ')}`;
  }
}

function formatExpectAssertion(
  expected: unknown,
  actual?: unknown,
  isDefect: boolean = false
): string {
  if (typeof expected === 'number' && Number.isFinite(expected)) {
    if (Number.isInteger(expected)) {
      return `expect(result).toEqual(${expected});`;
    }
    // If flagged as a defect due to exact IEEE-754 drift (e.g. 80.80000000000001 vs 80.8),
    // toBeCloseTo(..., 4) would pass and cause it.fails(...) to fail in Vitest.
    if (
      isDefect &&
      typeof actual === 'number' &&
      Number.isFinite(actual) &&
      actual !== expected &&
      Math.abs(actual - expected) < 5e-5
    ) {
      return `expect(result).toEqual(${expected});`;
    }
    return `expect(result).toBeCloseTo(${expected}, 4);`;
  }
  return `expect(result).toEqual(${JSON.stringify(expected)});`;
}

/**
 * Generates the clean Vitest regression test file.
 */
export function generateVitestRegressionSuite(options: ContractCompilationOptions): string {
  const { functionName, sourceFilePath, decisions, timestamp } = options;
  const time = timestamp || new Date().toISOString();
  const baseName = getSourceBaseName(sourceFilePath);
  const importRelPath = `./${baseName}.js`;

  const lines: string[] = [
    `// Generated by GitSpar - Deterministic Intent Contract`,
    `// Function: ${functionName} (${sourceFilePath})`,
    `// Verified: ${time}`,
    `import { describe, it, expect } from 'vitest';`,
    `import { ${functionName} } from '${importRelPath}';`,
    ``,
    `describe('Intent Contract: ${functionName}()', () => {`,
  ];

  decisions.forEach((decision, index) => {
    const { probe, verdict, expectedOutput, intentNote } = decision;
    const inputFormatted = JSON.stringify(probe.inputArgs);
    const probeIndex = index + 1;
    const note = intentNote || probe.description;

    if (verdict === 'INTENDED') {
      const normalizedOutput =
        probe.isFloatOutput && typeof probe.actualOutput === 'number'
          ? Number(probe.actualOutput.toFixed(4))
          : probe.actualOutput;
      lines.push(`  // #${probeIndex} [${probe.categoryLabel}]`);
      lines.push(`  it('${note.replace(/'/g, "\\'")}', () => {`);
      lines.push(`    const result = ${functionName}(...(${inputFormatted} as any));`);
      lines.push(`    ${formatExpectAssertion(normalizedOutput, probe.actualOutput, false)}`);
      lines.push(`  });`);
      lines.push(``);
    } else {
      const targetExpectation =
        expectedOutput !== undefined ? parseExpectedValue(expectedOutput) : 'CORRECTED_VALUE';
      const todoLabel = getDefectTodoLabel(probe.category);
      lines.push(`  // #${probeIndex} [DEFECT] ${todoLabel}`);
      lines.push(`  it.fails('${note.replace(/'/g, "\\'")}', () => {`);
      lines.push(`    // Observed: ${probe.actualOutputJson}`);
      lines.push(`    // Expected: ${JSON.stringify(targetExpectation)}`);
      lines.push(`    const result = ${functionName}(...(${inputFormatted} as any));`);
      lines.push(`    ${formatExpectAssertion(targetExpectation, probe.actualOutput, true)}`);
      lines.push(`  });`);
      lines.push(``);
    }
  });

  lines.push(`});`);
  return lines.join('\n');
}

/**
 * Generates the GitHub PR description markdown table.
 */
export function generatePrContractMarkdown(options: ContractCompilationOptions): string {
  const { functionName, sourceFilePath, decisions, timestamp } = options;
  const time = timestamp || new Date().toISOString();
  const baseName = getSourceBaseName(sourceFilePath);

  const lines: string[] = [
    `### GitSpar Deterministic PR Intent Contract (\`${functionName}\`)`,
    ``,
    `> **Contract Note:** Code owner probed ${decisions.length} edge cases against this diff. Decisions compiled into Vitest regression specs.`,
    ``,
    `| Edge Case Category | Input Arguments | Observed Output | Owner Verdict | Intent Specification |`,
    `| :--- | :--- | :--- | :---: | :--- |`,
  ];

  for (const decision of decisions) {
    const { probe, verdict, expectedOutput, intentNote } = decision;
    const inputCell = `\`${JSON.stringify(probe.inputArgs)}\``;
    const outputCell = `\`${probe.actualOutputJson}\``;
    const verdictBadge = verdict === 'INTENDED' ? '**INTENDED**' : '**DEFECT**';
    const parsedExpected = parseExpectedValue(expectedOutput);
    const formattedExpected =
      parsedExpected !== undefined ? JSON.stringify(parsedExpected) : '"CORRECTED_VALUE"';
    const noteCell =
      verdict === 'DEFECT'
        ? `Defect caught. Expected \`${formattedExpected}\` (${intentNote || 'fix required'})`
        : intentNote || probe.description;

    lines.push(
      `| **${probe.categoryLabel}** | ${inputCell} | ${outputCell} | ${verdictBadge} | ${noteCell} |`
    );
  }

  lines.push(``);
  lines.push(`*Generated by GitSpar at ${time}. Locked in \`${baseName}.spar.test.ts\`.*`);

  return lines.join('\n');
}
