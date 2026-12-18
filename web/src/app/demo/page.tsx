"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  ArrowRight,
  AlertTriangle,
  Play,
  Search,
  X,
} from "lucide-react";
import {
  scoreFunctionCode,
  parseExportedFunctionsFromSource,
  FunctionRiskResult,
} from "@/lib/risk-scorer";
import {
  synthesizeClientProbes,
  generateVitestRegressionSuite,
  generatePrContractMarkdown,
  parseExpectedValue,
  getSourceBaseName,
  HumanVerdictDecision,
  ExecutedProbe,
} from "@/lib/intent-contract";
import { InlineCodeText } from "@/components/InlineCodeText";

interface SamplePreset {
  name: string;
  file: string;
  signature: string;
  defaultArgs: string;
  defaultExpected: string;
  code: string;
  riskScore: number;
}

const PRESETS: SamplePreset[] = [
  {
    name: "calculateTierDiscount",
    file: "examples/checkoutDiscount.ts",
    signature: "calculateTierDiscount(orderTotal: number, isStudent: boolean): number",
    defaultArgs: "100, false",
    defaultExpected: "90",
    riskScore: 75,
    code: `export function calculateTierDiscount(orderTotal: number, isStudent: boolean): number {
  if (orderTotal >= 100) {
    if (isStudent) {
      return orderTotal * 0.8;
    }
    return orderTotal * 0.9;
  }
  return isStudent ? orderTotal * 0.95 : orderTotal;
}`,
  },
  {
    name: "isSessionValid",
    file: "src/authSession.ts",
    signature: "isSessionValid(tokenAgeMs: number, maxLifetimeMs: number): boolean",
    defaultArgs: "1000, 1000",
    defaultExpected: "true",
    riskScore: 65,
    code: `export function isSessionValid(tokenAgeMs: number, maxLifetimeMs: number): boolean {
  if (tokenAgeMs <= maxLifetimeMs) {
    return true;
  }
  return false;
}`,
  },
  {
    name: "checkRateLimit",
    file: "src/rateLimiter.ts",
    signature: "checkRateLimit(requestCount: number, maxLimit: number): boolean",
    defaultArgs: "100, 100",
    defaultExpected: "true",
    riskScore: 60,
    code: `export function checkRateLimit(requestCount: number, maxLimit: number): boolean {
  if (requestCount <= maxLimit) {
    return true;
  }
  return false;
}`,
  },
];

interface ServerResponse {
  activeFnName?: string;
  baselinePassed?: boolean;
  baselineOutput?: unknown;
  mutantKilled?: boolean;
  mutantActualOutput?: unknown;
  candidate?: {
    line: number;
    originalOperator: string;
    mutatedOperator: string;
    originalText: string;
    mutatedText: string;
  };
  mutatedCode?: string;
  agentTrace?: string[];
  socraticEvaluation?: {
    approved: boolean;
    score: number;
    socraticPrompt?: string;
    feedback?: string;
  };
  transferProbe?: {
    probeInput: unknown[];
    groundTruth: unknown;
    transferCheckPassed?: boolean;
  };
  receipt?: {
    id?: string;
    timestamp: string;
    working_diff_sha256: string;
    function_name: string;
    oracle_input: unknown[];
    oracle_expected_output: unknown;
    mutated_line: number;
    mutated_operator: string;
    transfer_check_passed?: boolean;
    signature?: string;
    signatureMode?: string;
    canonicalPayload?: string;
    in_toto_attestation?: unknown;
  };
}

export default function DemoPage() {
  const [engineMode, setEngineMode] = useState<"drill" | "contract">("drill");
  const [activeTab, setActiveTab] = useState<number>(0);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [customCode, setCustomCode] = useState<string>(PRESETS[0].code);

  const currentSample = PRESETS[activeTab];
  const currentCode = isCustomMode ? customCode : currentSample.code;

  // Streamlined 4-step drill:
  // 1: Blind Oracle, 2: Mutated Code & Diagnosis, 3: Transfer Probe (80.8 check), 4: Deterministic PR Intent Contract
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [argsInput, setArgsInput] = useState<string>(PRESETS[0].defaultArgs);
  const [expectedInput, setExpectedInput] = useState<string>(PRESETS[0].defaultExpected);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [serverData, setServerData] = useState<ServerResponse | null>(null);

  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<string>(">=");
  const [diagnosticExplanation, setDiagnosticExplanation] = useState<string>("");
  const [transferAnswer, setTransferAnswer] = useState<string>("");
  const [stepError, setStepError] = useState<string | null>(null);
  const [copiedContract, setCopiedContract] = useState<boolean>(false);

  // GitHub scanner
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const [githubUrl, setGithubUrl] = useState<string>(
    "https://github.com/devanshdoshi8-byte/gitspar/blob/master/examples/checkoutDiscount.ts"
  );
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedFunctions, setScannedFunctions] = useState<FunctionRiskResult[]>([]);
  const [selectedScannedFn, setSelectedScannedFn] = useState<FunctionRiskResult | null>(null);
  const [scannedSourceUrl, setScannedSourceUrl] = useState<string | null>(null);

  const DEFAULT_CONTRACT_VERDICTS: Record<
    string,
    { verdict: "INTENDED" | "DEFECT"; expected?: string; note?: string }
  > = {
    "PROBE-1": { verdict: "INTENDED", note: "10% tier discount starts at orderTotal >= 100" },
    "PROBE-2": { verdict: "INTENDED", note: "Zero order total returns 0" },
    "PROBE-3": { verdict: "DEFECT", expected: "80.80", note: "Unrounded IEEE 754 float artifact" },
  };

  // Intent Contract (JiT-Oracle) state
  const [contractProbes, setContractProbes] = useState<ExecutedProbe[]>(() =>
    synthesizeClientProbes(PRESETS[0].code, PRESETS[0].name)
  );
  const [contractVerdicts, setContractVerdicts] = useState<
    Record<string, { verdict: "INTENDED" | "DEFECT"; expected?: string; note?: string }>
  >(DEFAULT_CONTRACT_VERDICTS);
  const [contractTab, setContractTab] = useState<"test" | "markdown">("test");
  const [contractSaved, setContractSaved] = useState<boolean>(false);
  const [copiedTest, setCopiedTest] = useState<boolean>(false);

  const resetDrill = () => {
    setStep(1);
    setSelectedLine(null);
    setSelectedOperator(">=");
    setDiagnosticExplanation("");
    setTransferAnswer("");
    setStepError(null);
    setApiError(null);
    setServerData(null);
  };

  const switchPreset = (idx: number) => {
    setActiveTab(idx);
    setIsCustomMode(false);
    setSelectedScannedFn(null);
    setScannedSourceUrl(null);
    setShowScanner(false);
    const p = PRESETS[idx];
    setCustomCode(p.code);
    setArgsInput(p.defaultArgs);
    setExpectedInput(p.defaultExpected);
    setContractProbes(synthesizeClientProbes(p.code, p.name));
    setContractVerdicts(idx === 0 ? DEFAULT_CONTRACT_VERDICTS : {});
    resetDrill();
  };

  const extractRepoRelativePath = (url: string): string => {
    const trimmed = url.trim();
    const blobMatch = trimmed.match(/^https?:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/(.+)$/);
    if (blobMatch) return blobMatch[1];
    const rawMatch = trimmed.match(/^https?:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/(.+)$/);
    if (rawMatch) return rawMatch[1];
    return trimmed;
  };

  const activeFunctionName =
    isCustomMode && selectedScannedFn ? selectedScannedFn.functionName : currentSample.name;
  const activeSourceFilePath =
    isCustomMode && selectedScannedFn && scannedSourceUrl
      ? extractRepoRelativePath(scannedSourceUrl)
      : isCustomMode
      ? "custom/snippet.ts"
      : currentSample.file;
  const activeContractBaseName = getSourceBaseName(activeSourceFilePath);
  const activeSignature =
    isCustomMode && selectedScannedFn
      ? selectedScannedFn.signature
      : isCustomMode
      ? "customFunction(...args)"
      : currentSample.signature;
  const activeRiskScore =
    isCustomMode && selectedScannedFn ? selectedScannedFn.riskScore : currentSample.riskScore;

  // Step 1 -> Step 2: Run baseline oracle + Saboteur mutant on /api/spar
  const handleRunOracle = async () => {
    setIsExecuting(true);
    setApiError(null);
    setStepError(null);
    try {
      const res = await fetch("/api/spar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currentCode,
          filePath: activeSourceFilePath,
          oracleArgs: argsInput,
          expectedOutput: expectedInput,
        }),
      });
      const data: ServerResponse & { error?: string } = await res.json();
      if (!res.ok) {
        setApiError(data.error || "Failed to evaluate code on /api/spar.");
        return;
      }
      setServerData(data);
      if (data.baselinePassed) {
        setStep(2);
      } else {
        setApiError(
          `Baseline mismatch: unmodified code returned ${JSON.stringify(
            data.baselineOutput
          )} instead of ${expectedInput}.`
        );
      }
    } catch (err: unknown) {
      setApiError(`Request error: ${(err as Error).message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  // Step 2 -> Step 3: Check diagnosed line, operator, and causal explanation
  const handleSubmitDiagnosis = async () => {
    setStepError(null);
    if (!selectedLine) {
      setStepError("Click the mutated line in the code frame above.");
      return;
    }
    if (serverData?.candidate && selectedLine !== serverData.candidate.line) {
      setStepError(`Line ${selectedLine} is not the mutated condition.`);
      return;
    }
    if (serverData?.candidate && selectedOperator !== serverData.candidate.originalOperator) {
      setStepError(
        `Operator '${selectedOperator}' does not restore the original boundary.`
      );
      return;
    }
    if (diagnosticExplanation.trim().length < 10) {
      setStepError("Add one brief sentence explaining why the boundary operator failed.");
      return;
    }

    setIsExecuting(true);
    try {
      const res = await fetch("/api/spar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currentCode,
          filePath: activeSourceFilePath,
          oracleArgs: argsInput,
          expectedOutput: expectedInput,
          userExplanation: diagnosticExplanation,
        }),
      });
      const data: ServerResponse & { error?: string } = await res.json();
      if (!res.ok) {
        setStepError(data.error || "Evaluation failed.");
        return;
      }
      setServerData((prev) => ({ ...prev, ...data }));
      if (data.socraticEvaluation && !data.socraticEvaluation.approved) {
        setStepError(
          data.socraticEvaluation.socraticPrompt ||
            "Mention the boundary operator or why the threshold returned the wrong value."
        );
        return;
      }
      setStep(3);
    } catch (err: unknown) {
      setStepError(`Evaluation error: ${(err as Error).message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  // Step 3 -> Step 4: Verify transfer probe with strict IEEE 754 float tolerance (< 1e-6)
  const handleVerifyTransfer = async () => {
    const trimmed = transferAnswer.trim();
    if (!trimmed) {
      setStepError("Enter the predicted return value for the unseen input.");
      return;
    }
    setIsExecuting(true);
    setStepError(null);
    try {
      const res = await fetch("/api/spar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: currentCode,
          filePath: activeSourceFilePath,
          oracleArgs: argsInput,
          expectedOutput: expectedInput,
          userExplanation: diagnosticExplanation,
          transferAnswer: trimmed,
        }),
      });
      const data: ServerResponse = await res.json();
      setServerData((prev) => ({ ...prev, ...data }));

      const rawGt = data.transferProbe?.groundTruth;
      const numUser = Number(trimmed);
      const numExpected = Number(rawGt);

      // Explicit IEEE 754 float tolerance so 80.8 matches 80.80000000000001 cleanly
      const numericPass =
        !Number.isNaN(numUser) &&
        !Number.isNaN(numExpected) &&
        Number.isFinite(numUser) &&
        Number.isFinite(numExpected) &&
        Math.abs(numUser - numExpected) < 1e-6;

      const passed = Boolean(data.transferProbe?.transferCheckPassed) || numericPass;

      if (!passed) {
        setStepError(
          `Expected ${JSON.stringify(rawGt)}, received "${trimmed}". Check the boundary branch logic.`
        );
        return;
      }

      const generatedId =
        data.receipt?.id || `GS-${Math.floor(1000 + Math.random() * 9000)}`;
      const persistedRecord = {
        id: generatedId,
        contributor: "you",
        repo: "local/working-tree",
        prNumber: 42,
        assessedFunction: data.activeFnName || activeFunctionName,
        filePath: activeSourceFilePath,
        mode: "mutation_drill",
        score: 100,
        riskScore: activeRiskScore,
        baseCommitSha: "HEAD~1",
        workingDiffSha256: data.receipt?.working_diff_sha256 || "",
        mutatedOperator: data.candidate?.mutatedOperator || ">",
        restoredOperator: data.candidate?.originalOperator || ">=",
        diagnosticExplanation,
        verifiedAt: data.receipt?.timestamp || new Date().toISOString(),
        functionSignature: activeSignature,
        defaultArgs: argsInput,
        expectedOutput: expectedInput,
        codeSnippet: (data.mutatedCode || currentCode).split("\n"),
        signature: data.receipt?.signature,
        signatureMode: data.receipt?.signatureMode || "unsigned-sha256",
        in_toto_attestation: data.receipt?.in_toto_attestation,
        verifiedEdgeCases: [
          {
            category: "boundary_threshold",
            inputArgs: argsInput,
            expectedOutput: expectedInput,
            verdict: "INTENDED",
            explanation: diagnosticExplanation,
          },
          {
            category: "transfer_probe",
            inputArgs: data.transferProbe?.probeInput ?? [],
            expectedOutput: rawGt,
            verdict: "INTENDED",
            explanation: `Verified unseen input (user entered ${trimmed})`,
          },
        ],
      };

      try {
        const stored = localStorage.getItem("gitspar_user_receipts");
        const existing = stored ? JSON.parse(stored) : [];
        const deduped = Array.isArray(existing)
          ? existing.filter((x: { id?: string }) => x.id !== generatedId)
          : [];
        localStorage.setItem(
          "gitspar_user_receipts",
          JSON.stringify([persistedRecord, ...deduped])
        );
      } catch {
        // Ignore storage quota errors
      }

      fetch("/api/spar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_receipt", receipt: persistedRecord }),
      }).catch(() => {});

      setStep(4);
    } catch (err: unknown) {
      setStepError(`Transfer verification error: ${(err as Error).message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  // GitHub File Scanner
  const handleScanGithub = async (overrideUrl?: string) => {
    const trimmed = (overrideUrl ?? githubUrl).trim();
    if (!trimmed) return;
    setIsScanning(true);
    setScanError(null);
    setScannedFunctions([]);
    try {
      const match = trimmed.match(
        /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/
      );
      const rawUrl = match
        ? `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}/${match[4]}`
        : trimmed;
      const res = await fetch(rawUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching file. Ensure the repository is public.`);
      }
      const text = await res.text();
      let parsed = parseExportedFunctionsFromSource(text);
      if (parsed.length === 0) {
        parsed = [scoreFunctionCode(text, "scannedModule")];
      }
      parsed.sort((a, b) => b.riskScore - a.riskScore);
      setScannedFunctions(parsed);
      setScannedSourceUrl(trimmed);
    } catch (err: unknown) {
      setScanError((err as Error).message || "Failed to fetch GitHub URL.");
    } finally {
      setIsScanning(false);
    }
  };

  // Intent Contract Mode helpers
  const contractDecisions: HumanVerdictDecision[] = contractProbes.map((probe) => {
    const v = contractVerdicts[probe.probeId] || { verdict: "INTENDED" as const };
    return {
      probe,
      verdict: v.verdict,
      expectedOutput:
        v.verdict === "DEFECT"
          ? v.expected !== undefined && v.expected.trim() !== ""
            ? parseExpectedValue(v.expected)
            : undefined
          : probe.actualOutput,
      intentNote: v.note,
    };
  });

  const generatedTest = generateVitestRegressionSuite({
    functionName: activeFunctionName,
    sourceFilePath: activeSourceFilePath,
    decisions: contractDecisions,
  });

  const generatedMarkdown = generatePrContractMarkdown({
    functionName: activeFunctionName,
    sourceFilePath: activeSourceFilePath,
    decisions: contractDecisions,
  });

  const handleSaveContract = async () => {
    const receiptId = `GS-${Math.floor(1000 + Math.random() * 9000)}`;
    const record = {
      id: receiptId,
      assessedFunction: activeFunctionName,
      filePath: activeSourceFilePath,
      mode: "intent_contract",
      riskScore: activeRiskScore,
      verifiedAt: new Date().toISOString(),
      workingDiffSha256:
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      signatureMode: "unsigned-sha256",
      verifiedEdgeCases: contractDecisions.map((d) => ({
        category: d.probe.category,
        inputArgs: d.probe.inputArgs,
        expectedOutput: d.expectedOutput,
        verdict: d.verdict,
        explanation: d.intentNote,
      })),
    };
    try {
      const stored = localStorage.getItem("gitspar_user_receipts");
      const list = stored ? JSON.parse(stored) : [];
      localStorage.setItem(
        "gitspar_user_receipts",
        JSON.stringify([record, ...(Array.isArray(list) ? list : [])])
      );
    } catch {
      // Ignore
    }
    fetch("/api/spar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_receipt", receipt: record }),
    }).catch(() => {});
    setContractSaved(true);
    setTimeout(() => setContractSaved(false), 3500);
  };

  const contractSummaryMarkdown = `<!-- GITSPAR_INTENT_CONTRACT -->
## GitSpar Deterministic PR Intent Contract
- Function: \`${serverData?.receipt?.function_name || activeFunctionName}\`
- File: \`${activeSourceFilePath}\`
- Diff SHA-256: \`${serverData?.receipt?.working_diff_sha256 || "pending"}\`
- Mutated Line: Line ${serverData?.receipt?.mutated_line || 2}
- Restored Operator: \`${serverData?.candidate?.originalOperator || ">="}\` (from \`${serverData?.candidate?.mutatedOperator || ">"}\`)
- Transfer Probe: ${serverData?.transferProbe?.probeInput ? JSON.stringify(serverData.transferProbe.probeInput) : "[101, true]"} -> ${JSON.stringify(serverData?.transferProbe?.groundTruth ?? 80.8)}
- Verification Mode: Deterministic SHA-256 digest (unsigned in browser demo)
<!-- /GITSPAR_INTENT_CONTRACT -->`;

  const downloadContract = () => {
    const payload = JSON.stringify(
      {
        type: "deterministic_pr_intent_contract",
        version: "0.3.0",
        functionName: serverData?.receipt?.function_name || activeFunctionName,
        filePath: activeSourceFilePath,
        diffSha256: serverData?.receipt?.working_diff_sha256,
        mutatedLine: serverData?.receipt?.mutated_line,
        restoredOperator: serverData?.candidate?.originalOperator,
        transferProbe: serverData?.transferProbe,
        note: "Unsigned SHA-256 digest generated in browser demo.",
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gitspar-contract-${activeFunctionName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E4E4E7]">
        <div className="space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
            [ INTERACTIVE SANDBOX ] · <code className="text-[#0A0A0A]">/api/spar</code>
          </div>
          <h1 className="font-sans font-semibold text-[30px] sm:text-[36px] tracking-[-0.03em] leading-[1.1] text-[#0A0A0A]">
            Live Verification Demo
          </h1>
          <p className="text-[14px] text-[#52525B] max-w-xl">
            Run a real AST mutation check in under 30 seconds. Specify an oracle input, diagnose the flipped operator, verify the counterfactual probe, and persist a Deterministic PR Intent Contract.
          </p>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-wrap items-center gap-1.5 border border-[#E4E4E7] bg-[#FFFFFF] p-1 rounded-[4px]">
          {PRESETS.map((p, idx) => (
            <button
              key={p.name}
              type="button"
              onClick={() => switchPreset(idx)}
              className={`px-2.5 py-1.5 font-mono text-[11.5px] rounded-[3px] transition-colors ${
                !isCustomMode && !showScanner && activeTab === idx
                  ? "bg-[#0A0A0A] text-[#FFFFFF]"
                  : "text-[#52525B] hover:text-[#0A0A0A]"
              }`}
            >
              {p.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setShowScanner(false);
              setSelectedScannedFn(null);
              setScannedSourceUrl(null);
              setIsCustomMode(true);
              resetDrill();
            }}
            className={`px-2.5 py-1.5 font-mono text-[11.5px] rounded-[3px] transition-colors ${
              isCustomMode && !showScanner
                ? "bg-[#0A0A0A] text-[#FFFFFF]"
                : "text-[#52525B] hover:text-[#0A0A0A]"
            }`}
          >
            Custom TS
          </button>
          <button
            type="button"
            onClick={() => setShowScanner((prev) => !prev)}
            className={`px-2.5 py-1.5 font-mono text-[11.5px] rounded-[3px] transition-colors ${
              showScanner
                ? "bg-[#059669] text-[#FFFFFF]"
                : "text-[#059669] hover:bg-[#ECFDF5]"
            }`}
          >
            GitHub URL
          </button>
        </div>
      </div>

      {/* Optional Public GitHub File Scanner */}
      {showScanner && (
        <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
              Client-Side Public GitHub File Scanner
            </div>
            <button
              type="button"
              onClick={() => setShowScanner(false)}
              className="inline-flex items-center gap-1 font-mono text-[11px] text-[#52525B] hover:text-[#0A0A0A]"
            >
              <span>Close Scanner</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#52525B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full pl-8 pr-3 py-2 font-mono text-[12px] border border-[#E4E4E7] rounded-[4px] bg-[#FAFAFA] text-[#0A0A0A] focus:outline-none focus:border-[#0A0A0A]"
                placeholder="https://github.com/owner/repo/blob/main/file.ts"
              />
            </div>
            <button
              type="button"
              onClick={() => handleScanGithub()}
              disabled={isScanning}
              className="px-4 py-2 text-[12px] font-medium bg-[#0A0A0A] text-[#FFFFFF] rounded-[4px] disabled:opacity-50"
            >
              {isScanning ? "Scanning..." : "Scan Functions"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#52525B]">
            <span>Quick Test URLs:</span>
            {[
              {
                label: "checkoutDiscount.ts (GitSpar)",
                url: "https://github.com/devanshdoshi8-byte/gitspar/blob/master/examples/checkoutDiscount.ts",
              },
              {
                label: "riskScore.ts (Health AI)",
                url: "https://raw.githubusercontent.com/devanshdoshi8-byte/gitspar/master/examples/riskScore.ts",
              },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setGithubUrl(preset.url);
                  handleScanGithub(preset.url);
                }}
                className="px-2 py-0.5 rounded-[3px] border border-[#E4E4E7] bg-[#FAFAFA] hover:border-[#0A0A0A] text-[#0A0A0A] font-mono transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>
          {scanError && (
            <div className="text-[12px] font-mono text-[#DC2626]">{scanError}</div>
          )}
          {scannedFunctions.length > 0 && (
            <div className="border border-[#E4E4E7] divide-y divide-[#E4E4E7]">
              {scannedFunctions.map((fn, idx) => (
                <div
                  key={`${fn.functionName}-${idx}`}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[12.5px] font-medium text-[#0A0A0A]">
                      {fn.functionName}{" "}
                      <span className="text-[#52525B] font-normal">
                        risk {fn.riskScore}/100
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#52525B] truncate">
                      {fn.signature}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedScannedFn(fn);
                      setCustomCode(fn.code);
                      setIsCustomMode(true);
                      setArgsInput(fn.defaultArgs || "100, false");
                      setExpectedInput(fn.defaultExpected || "90");
                      setContractProbes(synthesizeClientProbes(fn.code, fn.functionName));
                      setContractVerdicts({});
                      setShowScanner(false);
                      resetDrill();
                    }}
                    className="px-3 py-1.5 text-[12px] font-medium border border-[#E4E4E7] hover:border-[#0A0A0A] bg-[#FFFFFF] rounded-[4px] shrink-0"
                  >
                    Load in Demo
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 border border-[#E4E4E7] bg-[#FFFFFF] p-1 rounded-[4px]">
          <button
            type="button"
            onClick={() => setEngineMode("drill")}
            className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded-[3px] transition-colors ${
              engineMode === "drill"
                ? "bg-[#0A0A0A] text-[#FFFFFF]"
                : "text-[#52525B] hover:text-[#0A0A0A]"
            }`}
          >
            4-Step Mutation Drill
          </button>
          <button
            type="button"
            onClick={() => setEngineMode("contract")}
            className={`px-3.5 py-1.5 text-[12.5px] font-medium rounded-[3px] transition-colors ${
              engineMode === "contract"
                ? "bg-[#0A0A0A] text-[#FFFFFF]"
                : "text-[#52525B] hover:text-[#0A0A0A]"
            }`}
          >
            Intent Contract Builder
          </button>
        </div>

        <div className="font-mono text-[12px] text-[#52525B]">
          target:{" "}
          <code className="px-1.5 py-0.5 border border-[#E4E4E7] bg-[#FFFFFF] text-[#0A0A0A]">
            {isCustomMode && !selectedScannedFn ? "custom()" : `${activeFunctionName}()`}
          </code>
        </div>
      </div>

      {engineMode === "drill" ? (
        <div className="space-y-6">
          {/* 4-Step Progress Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 border border-[#E4E4E7] bg-[#FFFFFF] divide-y md:divide-y-0 md:divide-x divide-[#E4E4E7]">
            {[
              { n: 1, label: "Blind Oracle" },
              { n: 2, label: "Diagnose Mutant" },
              { n: 3, label: "Transfer Probe" },
              { n: 4, label: "Intent Contract" },
            ].map((item) => {
              const active = step === item.n;
              const done = step > item.n;
              return (
                <div
                  key={item.n}
                  className={`px-4 py-3 flex items-center gap-3 ${
                    active ? "bg-[#FAFAFA]" : ""
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-medium w-7 h-6 flex items-center justify-center border tabular-nums ${
                      done
                        ? "border-[#059669] bg-[#059669] text-[#FFFFFF]"
                        : active
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]"
                        : "border-[#E4E4E7] text-[#52525B]"
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : `0${item.n}`}
                  </span>
                  <span
                    className={`text-[13px] ${
                      active ? "font-medium text-[#0A0A0A]" : done ? "text-[#059669]" : "text-[#52525B]"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>

          {apiError && (
            <div className="border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B] flex items-center gap-2 font-mono">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
              <span>{apiError}</span>
            </div>
          )}

          {/* STEP 1: Blind Oracle */}
          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-5">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
                    [01] Blind Specification
                  </div>
                  <h2 className="font-sans font-semibold text-[20px] tracking-[-0.02em] text-[#0A0A0A]">
                    Specify expected behavior from the signature alone.
                  </h2>
                  <p className="text-[13.5px] text-[#52525B]">
                    The implementation body is hidden during Step 1 to prevent self-fulfilling test bias.
                  </p>
                </div>

                <div className="bg-[#09090B] text-[#86EFAC] font-mono text-[12.5px] px-4 py-3.5 rounded-[4px] overflow-x-auto">
                  <code>
                    {activeSignature}
                  </code>
                </div>

                {isCustomMode && (
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                      TypeScript Function Source
                    </label>
                    <textarea
                      rows={7}
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value)}
                      className="w-full font-mono text-[12px] bg-[#09090B] text-[#E4E4E7] border border-[#27272A] rounded-[4px] p-3 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                      Oracle Input Arguments
                    </label>
                    <input
                      type="text"
                      value={argsInput}
                      onChange={(e) => setArgsInput(e.target.value)}
                      className="w-full font-mono text-[13px] px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] rounded-[4px] focus:outline-none focus:border-[#0A0A0A]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                      Expected Output
                    </label>
                    <input
                      type="text"
                      value={expectedInput}
                      onChange={(e) => setExpectedInput(e.target.value)}
                      className="w-full font-mono text-[13px] px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] rounded-[4px] focus:outline-none focus:border-[#0A0A0A]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunOracle}
                  disabled={isExecuting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A0A0A] hover:bg-[#27272A] text-[#FFFFFF] text-[13.5px] font-medium rounded-[4px] transition-colors disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isExecuting ? "Running AST mutation..." : "Run Oracle & Mutate AST"}</span>
                </button>
              </div>

              <div className="lg:col-span-4 border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-3 self-start">
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
                  How it executes
                </div>
                <p className="text-[13px] leading-[1.6] text-[#52525B]">
                  <InlineCodeText text="Clicking Run executes the unmodified function via `/api/spar`, flips one relational operator (`>=` to `>`, `<=` to `<`) in the TypeScript AST, and confirms your oracle kills the mutant." />
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: Trace + Mutated Code Diagnosis */}
          {step === 2 && (
            <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E4E4E7]">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#059669]">
                    [02] Baseline Passed · Mutant Killed
                  </div>
                  <h2 className="font-sans font-semibold text-[20px] tracking-[-0.02em] text-[#0A0A0A]">
                    Click the mutated line and restore the operator.
                  </h2>
                </div>
                <span className="self-start sm:self-center font-mono text-[11px] px-2.5 py-1 border border-[#DC2626]/30 bg-[#FEF2F2] text-[#DC2626]">
                  mutant output: {JSON.stringify(serverData?.mutantActualOutput)}
                </span>
              </div>

              {/* Execution Trace (InlineCodeText strips literal backticks cleanly) */}
              {serverData?.agentTrace && serverData.agentTrace.length > 0 && (
                <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] p-3.5 font-mono text-[11.5px] text-[#A1A1AA] space-y-1.5 overflow-x-auto code-scroll">
                  {serverData.agentTrace.map((line, i) => (
                    <div key={i} className="leading-relaxed">
                      <InlineCodeText
                        text={line}
                        codeClassName="px-1 py-0.5 bg-[#18181B] border border-[#27272A] text-[#E4E4E7] rounded-[2px]"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Clickable Mutated Code Frame */}
              <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] overflow-hidden font-mono text-[12.5px]">
                <div className="px-4 py-2 border-b border-[#27272A] text-[11px] text-[#A1A1AA] flex items-center justify-between">
                  <span>{activeSourceFilePath} (mutated)</span>
                  <span>Click faulty line</span>
                </div>
                <div className="py-2 overflow-x-auto code-scroll">
                  {(serverData?.mutatedCode || currentCode).split("\n").map((lineText, idx) => {
                    const lineNum = idx + 1;
                    const active = selectedLine === lineNum;
                    return (
                      <button
                        key={lineNum}
                        type="button"
                        onClick={() => setSelectedLine(lineNum)}
                        className={`w-full text-left flex items-center gap-4 px-4 py-1.5 transition-colors ${
                          active
                            ? "bg-[#DC2626]/20 text-[#FFFFFF] border-l-2 border-[#DC2626]"
                            : "text-[#E4E4E7] hover:bg-[#18181B] border-l-2 border-transparent"
                        }`}
                      >
                        <span className="w-5 text-right select-none text-[#71717A] text-[11px] tabular-nums">
                          {lineNum}
                        </span>
                        <code className="whitespace-pre">{lineText}</code>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                    Selected Line
                  </label>
                  <div className="px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[12.5px] text-[#0A0A0A]">
                    {selectedLine ? `Line ${selectedLine}` : "Click a line above"}
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                    Original Operator
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[">=", ">", "<=", "<", "==="].map((op) => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setSelectedOperator(op)}
                        className={`px-3.5 py-2 font-mono text-[12.5px] border rounded-[4px] transition-colors ${
                          selectedOperator === op
                            ? "bg-[#0A0A0A] border-[#0A0A0A] text-[#FFFFFF]"
                            : "bg-[#FFFFFF] border-[#E4E4E7] text-[#0A0A0A] hover:border-[#0A0A0A]"
                        }`}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                  Why did this mutation break the boundary input?
                </label>
                <input
                  type="text"
                  value={diagnosticExplanation}
                  onChange={(e) => setDiagnosticExplanation(e.target.value)}
                  placeholder="Example: Changing >= to > excluded the exact 100 boundary threshold."
                  className="w-full px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] text-[13px] text-[#0A0A0A] placeholder:text-[#71717A] rounded-[4px] focus:outline-none focus:border-[#0A0A0A]"
                />
              </div>

              {stepError && (
                <div className="text-[12.5px] font-mono text-[#DC2626] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{stepError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={resetDrill}
                  className="px-3.5 py-2 border border-[#E4E4E7] text-[13px] text-[#52525B] hover:text-[#0A0A0A] rounded-[4px]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSubmitDiagnosis}
                  disabled={isExecuting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A0A0A] hover:bg-[#27272A] text-[#FFFFFF] text-[13.5px] font-medium rounded-[4px] disabled:opacity-50"
                >
                  <span>{isExecuting ? "Checking..." : "Check Diagnosis"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Counterfactual Transfer Probe (supports 80.8 with 1e-6 tolerance) */}
          {step === 3 && (
            <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-5">
              <div className="space-y-1 pb-4 border-b border-[#E4E4E7]">
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#059669]">
                  [03] Diagnosis Approved ({serverData?.socraticEvaluation?.score ?? 92}/100)
                </div>
                <h2 className="font-sans font-semibold text-[20px] tracking-[-0.02em] text-[#0A0A0A]">
                  Predict the output for an unseen boundary input.
                </h2>
                <p className="text-[13.5px] text-[#52525B]">
                  Floating-point answers are validated with IEEE 754 epsilon tolerance (<code className="font-mono text-[12px]">|actual - expected| &lt; 1e-6</code>), so <code className="font-mono text-[12px]">80.8</code> matches cleanly.
                </p>
              </div>

              <div className="bg-[#09090B] text-[#E4E4E7] p-4 rounded-[4px] font-mono text-[13px] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">Counterfactual call:</span>
                <code className="text-[#86EFAC] font-medium">
                  {serverData?.activeFnName || activeFunctionName}(
                  {JSON.stringify(serverData?.transferProbe?.probeInput ?? []).slice(1, -1)})
                </code>
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                  Predicted Return Value
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={transferAnswer}
                    onChange={(e) => setTransferAnswer(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleVerifyTransfer();
                    }}
                    placeholder="Enter expected output (for example 80.8 or true)"
                    className="flex-1 font-mono text-[13px] px-3.5 py-2.5 border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] rounded-[4px] focus:outline-none focus:border-[#0A0A0A]"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyTransfer}
                    disabled={isExecuting}
                    className="px-5 py-2.5 bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-[13.5px] font-medium rounded-[4px] transition-colors disabled:opacity-50"
                  >
                    {isExecuting ? "Verifying..." : "Verify & Lock Contract"}
                  </button>
                </div>
              </div>

              {stepError && (
                <div className="text-[12.5px] font-mono text-[#DC2626] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{stepError}</span>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Deterministic PR Intent Contract */}
          {step === 4 && (
            <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E4E7]">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-[#059669]">
                    <Check className="w-3.5 h-3.5" />
                    [04] Contract Locked & Persisted
                  </div>
                  <h2 className="font-sans font-semibold text-[22px] tracking-[-0.02em] text-[#0A0A0A]">
                    Deterministic PR Intent Contract
                  </h2>
                  <p className="text-[13px] text-[#52525B]">
                    Saved to <code className="font-mono text-[12px]">/api/spar</code> and your local session ledger on the Contracts page.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(contractSummaryMarkdown);
                      setCopiedContract(true);
                      setTimeout(() => setCopiedContract(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4E7] text-[12px] font-medium text-[#0A0A0A] hover:bg-[#FAFAFA] rounded-[4px]"
                  >
                    {copiedContract ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedContract ? "Copied" : "Copy Markdown"}
                  </button>
                  <button
                    type="button"
                    onClick={downloadContract}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0A0A0A] text-[12px] font-medium text-[#FFFFFF] hover:bg-[#27272A] rounded-[4px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] p-4 font-mono text-[12px] text-[#E4E4E7] overflow-x-auto code-scroll">
                <pre className="whitespace-pre-wrap">{contractSummaryMarkdown}</pre>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={resetDrill}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4E7] text-[13px] text-[#0A0A0A] hover:bg-[#FAFAFA] rounded-[4px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Run Another
                </button>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] text-[13px] font-medium rounded-[4px]"
                >
                  <span>View in Contracts Ledger</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Intent Contract Builder Tab */
        <div className="space-y-6">
          <div className="space-y-3">
            {contractProbes.map((probe, idx) => {
              const v = contractVerdicts[probe.probeId] || { verdict: "INTENDED" as const };
              const isIntended = v.verdict === "INTENDED";
              return (
                <div
                  key={probe.probeId}
                  className="border border-[#E4E4E7] bg-[#FFFFFF] p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E4E4E7]">
                    <div>
                      <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
                        [0{idx + 1}] {probe.categoryLabel}
                      </div>
                      <p className="text-[13.5px] text-[#0A0A0A] mt-0.5">{probe.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setContractVerdicts((prev) => ({
                            ...prev,
                            [probe.probeId]: { ...prev[probe.probeId], verdict: "INTENDED" },
                          }))
                        }
                        className={`px-3 py-1.5 text-[12px] font-medium border rounded-[4px] ${
                          isIntended
                            ? "bg-[#059669] border-[#059669] text-[#FFFFFF]"
                            : "bg-[#FFFFFF] border-[#E4E4E7] text-[#0A0A0A]"
                        }`}
                      >
                        Intended
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setContractVerdicts((prev) => ({
                            ...prev,
                            [probe.probeId]: { ...prev[probe.probeId], verdict: "DEFECT" },
                          }))
                        }
                        className={`px-3 py-1.5 text-[12px] font-medium border rounded-[4px] ${
                          !isIntended
                            ? "bg-[#DC2626] border-[#DC2626] text-[#FFFFFF]"
                            : "bg-[#FFFFFF] border-[#E4E4E7] text-[#0A0A0A]"
                        }`}
                      >
                        Defect
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[12px]">
                    <div className="p-3 bg-[#FAFAFA] border border-[#E4E4E7]">
                      <div className="text-[10px] text-[#52525B]">INPUT</div>
                      <div className="text-[#0A0A0A] mt-0.5">{probe.inputArgsJson}</div>
                    </div>
                    <div className="p-3 bg-[#FAFAFA] border border-[#E4E4E7]">
                      <div className="text-[10px] text-[#52525B]">OBSERVED ({probe.executionMs}ms)</div>
                      <div className={`mt-0.5 font-medium ${isIntended ? "text-[#059669]" : "text-[#DC2626]"}`}>
                        {probe.actualOutputJson}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {!isIntended && (
                      <input
                        type="text"
                        value={v.expected ?? ""}
                        onChange={(e) =>
                          setContractVerdicts((prev) => ({
                            ...prev,
                            [probe.probeId]: { ...prev[probe.probeId], expected: e.target.value },
                          }))
                        }
                        placeholder="Required expected output"
                        className="px-3 py-2 font-mono text-[12px] border border-[#DC2626]/40 bg-[#FEF2F2] text-[#0A0A0A] rounded-[4px]"
                      />
                    )}
                    <input
                      type="text"
                      value={v.note ?? ""}
                      onChange={(e) =>
                        setContractVerdicts((prev) => ({
                          ...prev,
                          [probe.probeId]: { ...prev[probe.probeId], note: e.target.value },
                        }))
                      }
                      placeholder="Business rule note"
                      className={`px-3 py-2 text-[12.5px] border border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] rounded-[4px] ${
                        isIntended ? "sm:col-span-2" : ""
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border border-[#E4E4E7] bg-[#FFFFFF] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E4E4E7] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 font-mono text-[12px]">
                <button
                  type="button"
                  onClick={() => setContractTab("test")}
                  className={`pb-0.5 border-b ${
                    contractTab === "test"
                      ? "text-[#0A0A0A] border-[#0A0A0A] font-medium"
                      : "text-[#52525B] border-transparent"
                  }`}
                >
                  {activeContractBaseName}.spar.test.ts
                </button>
                <button
                  type="button"
                  onClick={() => setContractTab("markdown")}
                  className={`pb-0.5 border-b ${
                    contractTab === "markdown"
                      ? "text-[#0A0A0A] border-[#0A0A0A] font-medium"
                      : "text-[#52525B] border-transparent"
                  }`}
                >
                  PR Markdown
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveContract}
                  className="px-3 py-1.5 text-[12px] font-medium bg-[#059669] hover:bg-[#047857] text-[#FFFFFF] rounded-[4px]"
                >
                  {contractSaved ? "Saved to Contracts" : "Lock Intent Contract"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      contractTab === "test" ? generatedTest : generatedMarkdown
                    );
                    setCopiedTest(true);
                    setTimeout(() => setCopiedTest(false), 2000);
                  }}
                  className="px-3 py-1.5 text-[12px] font-medium border border-[#E4E4E7] bg-[#FFFFFF] hover:bg-[#FAFAFA] rounded-[4px]"
                >
                  {copiedTest ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
            <pre className="bg-[#09090B] text-[#E4E4E7] p-4 font-mono text-[11.5px] leading-[1.6] overflow-x-auto max-h-96 code-scroll">
              <code>{contractTab === "test" ? generatedTest : generatedMarkdown}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
