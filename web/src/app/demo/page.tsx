"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  ArrowRight,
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
  label: string;
  signature: string;
  defaultArgs: string;
  defaultExpected: string;
  code: string;
}

const PRESETS: SamplePreset[] = [
  {
    name: "calculateTierDiscount",
    file: "examples/checkoutDiscount.ts",
    label: "checkoutDiscount.ts",
    signature: "calculateTierDiscount(orderTotal: number, isStudent: boolean): number",
    defaultArgs: "100, false",
    defaultExpected: "90",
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
    label: "authSession.ts",
    signature: "isSessionValid(tokenAgeMs: number, maxLifetimeMs: number): boolean",
    defaultArgs: "1000, 1000",
    defaultExpected: "true",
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
    label: "rateLimiter.ts",
    signature: "checkRateLimit(requestCount: number, maxLimit: number): boolean",
    defaultArgs: "100, 100",
    defaultExpected: "true",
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
  actualOutput?: unknown;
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

const DEFAULT_CONTRACT_VERDICTS: Record<
  string,
  { verdict: "INTENDED" | "DEFECT"; expected?: string; note?: string }
> = {
  "PROBE-1": { verdict: "INTENDED", note: "10% tier discount starts at orderTotal >= 100" },
  "PROBE-2": { verdict: "INTENDED", note: "Zero order total returns 0" },
  "PROBE-3": { verdict: "DEFECT", expected: "80.80", note: "Unrounded IEEE 754 float artifact" },
};

function buildRiskTags(code: string, breakdown: FunctionRiskResult["breakdown"]): string[] {
  const tags: string[] = [];
  if (breakdown.boundaryOperators > 0) tags.push("Boundary");
  if (breakdown.sensitiveKeywords > 0) {
    const isFinancial = /discount|price|tax|gst|balance|refund|credit/i.test(code);
    const isSecurity = /auth|token|limit/i.test(code);
    if (isFinancial) tags.push("Financial");
    if (isSecurity) tags.push("Security");
    if (!isFinancial && !isSecurity) tags.push("Sensitive");
  }
  if (breakdown.branchingComplexity > 0) tags.push("Branching");
  if (breakdown.missingJsDoc > 0) tags.push("No JSDoc");
  return tags;
}

export default function DemoPage() {
  const [engineMode, setEngineMode] = useState<"contract" | "spar">("contract");
  const [activeTab, setActiveTab] = useState<number>(0);
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false);
  const [customCode, setCustomCode] = useState<string>(PRESETS[0].code);

  const currentSample = PRESETS[activeTab];
  const currentCode = isCustomMode ? customCode : currentSample.code;

  // Boundary Spar (4-step mutation drill) state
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

  // Collapsible GitHub file scanner
  const [showScanner, setShowScanner] = useState<boolean>(false);
  const [githubUrl, setGithubUrl] = useState<string>(
    "https://github.com/devanshdoshi8-byte/gitspar/blob/master/examples/checkoutDiscount.ts"
  );
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedFunctions, setScannedFunctions] = useState<FunctionRiskResult[]>([]);
  const [selectedScannedFn, setSelectedScannedFn] = useState<FunctionRiskResult | null>(null);
  const [scannedSourceUrl, setScannedSourceUrl] = useState<string | null>(null);

  // Intent Contract state
  const [contractProbes, setContractProbes] = useState<ExecutedProbe[]>(() =>
    synthesizeClientProbes(PRESETS[0].code, PRESETS[0].name)
  );
  const [contractVerdicts, setContractVerdicts] = useState<
    Record<string, { verdict: "INTENDED" | "DEFECT"; expected?: string; note?: string }>
  >(DEFAULT_CONTRACT_VERDICTS);
  const [contractTab, setContractTab] = useState<"test" | "markdown">("test");
  const [contractSaved, setContractSaved] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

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

  const extractRepoRelativePath = (url: string): string => {
    const trimmed = url.trim();
    const blobMatch = trimmed.match(/^https?:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[^/]+\/(.+)$/);
    if (blobMatch) return blobMatch[1];
    const rawMatch = trimmed.match(/^https?:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/(.+)$/);
    if (rawMatch) return rawMatch[1];
    return trimmed;
  };

  const inferCustomFunctionName = (code: string): string => {
    const fnMatch = code.match(/function\s+([a-zA-Z0-9_$]+)\s*\(/);
    if (fnMatch) return fnMatch[1];
    const arrowMatch = code.match(/(?:const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\(/);
    if (arrowMatch) return arrowMatch[1];
    return "customFunction";
  };

  const activeFunctionName =
    isCustomMode && selectedScannedFn
      ? selectedScannedFn.functionName
      : isCustomMode
      ? inferCustomFunctionName(customCode)
      : currentSample.name;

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
      ? `${activeFunctionName}(...args)`
      : currentSample.signature;

  const riskAnalysis = scoreFunctionCode(currentCode, activeFunctionName, activeSignature);
  const activeRiskScore = riskAnalysis.riskScore;
  const riskTags = buildRiskTags(currentCode, riskAnalysis.breakdown);

  const switchPreset = (idx: number) => {
    setActiveTab(idx);
    setIsCustomMode(false);
    setSelectedScannedFn(null);
    setScannedSourceUrl(null);
    const p = PRESETS[idx];
    setCustomCode(p.code);
    setArgsInput(p.defaultArgs);
    setExpectedInput(p.defaultExpected);
    setContractProbes(synthesizeClientProbes(p.code, p.name));
    setContractVerdicts(idx === 0 ? DEFAULT_CONTRACT_VERDICTS : {});
    resetDrill();
  };

  const rerunCustomProbes = () => {
    const fnName = selectedScannedFn ? selectedScannedFn.functionName : inferCustomFunctionName(customCode);
    setContractProbes(synthesizeClientProbes(customCode, fnName));
    setContractVerdicts({});
  };

  // Boundary Spar: Step 1 -> Step 2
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
            data.actualOutput ?? data.baselineOutput
          )} instead of ${expectedInput}.`
        );
      }
    } catch (err: unknown) {
      setApiError(`Request error: ${(err as Error).message}`);
    } finally {
      setIsExecuting(false);
    }
  };

  // Boundary Spar: Step 2 -> Step 3
  const handleSubmitDiagnosis = async () => {
    setStepError(null);
    if (!selectedLine) {
      setStepError("Select the mutated line in the code block above.");
      return;
    }
    if (serverData?.candidate && selectedLine !== serverData.candidate.line) {
      setStepError(`Line ${selectedLine} is not the mutated condition.`);
      return;
    }
    if (serverData?.candidate && selectedOperator !== serverData.candidate.originalOperator) {
      setStepError(`Operator '${selectedOperator}' does not restore the original boundary.`);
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

  // Boundary Spar: Step 3 -> Step 4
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
      const data: ServerResponse & { error?: string } = await res.json();
      if (!res.ok) {
        setStepError(data.error || "Transfer verification failed.");
        return;
      }
      setServerData((prev) => ({ ...prev, ...data }));

      const rawGt = data.transferProbe?.groundTruth;
      const cleanUser = trimmed.replace(/^[$€£]\s*/, "").replace(/,/g, "");
      const cleanExpected =
        typeof rawGt === "string"
          ? rawGt.trim().replace(/^[$€£]\s*/, "").replace(/,/g, "")
          : rawGt;
      const numUser = cleanUser === "" ? Number.NaN : Number(cleanUser);
      const numExpected = cleanExpected === "" ? Number.NaN : Number(cleanExpected);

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

  // GitHub file scanner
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

  // Intent Contract compilation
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
    let diffSha256 = "";
    try {
      const encoded = new TextEncoder().encode(currentCode);
      const digest = await crypto.subtle.digest("SHA-256", encoded);
      diffSha256 = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      diffSha256 = "unsigned-browser-session";
    }
    const record = {
      id: receiptId,
      assessedFunction: activeFunctionName,
      filePath: activeSourceFilePath,
      functionSignature: activeSignature,
      codeSnippet: currentCode.split("\n"),
      mode: "intent_contract",
      riskScore: activeRiskScore,
      verifiedAt: new Date().toISOString(),
      workingDiffSha256: diffSha256,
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
    setTimeout(() => setContractSaved(false), 3000);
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
    <div className="max-w-5xl mx-auto px-6 py-12 space-y-8">
      {/* Top Toolbar: Mode Switch + Presets + Collapsible Scan Trigger */}
      <div className="space-y-4 pb-6 border-b border-[#E4E4E7]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Segmented Switch */}
          <div className="inline-flex items-center border border-[#E4E4E7] bg-[#FFFFFF] p-0.5 rounded-[4px] self-start">
            <button
              type="button"
              onClick={() => setEngineMode("contract")}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded-[3px] transition-colors ${
                engineMode === "contract"
                  ? "bg-[#18181B] text-[#FFFFFF]"
                  : "text-[#52525B] hover:text-[#09090B]"
              }`}
            >
              Intent Contract
            </button>
            <button
              type="button"
              onClick={() => setEngineMode("spar")}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded-[3px] transition-colors ${
                engineMode === "spar"
                  ? "bg-[#18181B] text-[#FFFFFF]"
                  : "text-[#52525B] hover:text-[#09090B]"
              }`}
            >
              Boundary Spar
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select sample function"
              value={isCustomMode ? "custom" : String(activeTab)}
              onChange={(e) => {
                if (e.target.value === "custom") {
                  setSelectedScannedFn(null);
                  setScannedSourceUrl(null);
                  setIsCustomMode(true);
                  resetDrill();
                } else {
                  switchPreset(Number(e.target.value));
                }
              }}
              className="px-3 py-1.5 text-[12px] font-mono border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] rounded-[4px] focus:outline-none focus:border-[#09090B]"
            >
              {PRESETS.map((p, idx) => (
                <option key={p.name} value={idx}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Custom TS</option>
            </select>

            <button
              type="button"
              onClick={() => setShowScanner((prev) => !prev)}
              aria-expanded={showScanner}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border rounded-[4px] transition-colors ${
                showScanner
                  ? "border-[#09090B] bg-[#F4F4F5] text-[#09090B]"
                  : "border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#A1A1AA] text-[#09090B]"
              }`}
            >
              <Search className="w-3.5 h-3.5 text-[#52525B]" />
              <span>Scan GitHub File</span>
            </button>
          </div>
        </div>

        {/* Collapsible Scan GitHub File Bar */}
        {showScanner && (
          <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-4 rounded-[4px] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#09090B]">
                Scan GitHub File
              </span>
              <button
                type="button"
                onClick={() => setShowScanner(false)}
                aria-label="Close Scan GitHub File bar"
                className="p-1 text-[#52525B] hover:text-[#09090B] rounded-[3px]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleScanGithub();
                }}
                className="flex-1 px-3 py-2 font-mono text-[12px] border border-[#E4E4E7] rounded-[4px] bg-[#FAFAFA] text-[#09090B] focus:outline-none focus:border-[#09090B]"
                placeholder="https://github.com/owner/repo/blob/main/file.ts"
              />
              <button
                type="button"
                onClick={() => handleScanGithub()}
                disabled={isScanning}
                className="px-4 py-2 text-[12px] font-medium bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] rounded-[4px] disabled:opacity-50 shrink-0"
              >
                {isScanning ? "Scanning..." : "Scan"}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#52525B]">
              <span>Examples:</span>
              {[
                {
                  label: "checkoutDiscount.ts",
                  url: "https://github.com/devanshdoshi8-byte/gitspar/blob/master/examples/checkoutDiscount.ts",
                },
                {
                  label: "riskScore.ts",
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
                  className="font-mono text-[#09090B] underline underline-offset-4 hover:text-[#52525B]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {scanError && (
              <div className="flex items-center gap-2 text-[12px] font-mono text-[#09090B]">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                <span>{scanError}</span>
              </div>
            )}
            {scannedFunctions.length > 0 && (
              <div className="border-t border-[#E4E4E7] divide-y divide-[#E4E4E7] pt-1">
                {scannedFunctions.map((fn, idx) => (
                  <div
                    key={`${fn.functionName}-${idx}`}
                    className="py-2.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 font-mono text-[12px]">
                      <span className="text-[#09090B] font-medium">{fn.functionName}</span>
                      <span className="text-[#52525B]"> · Risk {fn.riskScore}/100</span>
                      <div className="text-[11px] text-[#52525B] truncate">{fn.signature}</div>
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
                      className="px-3 py-1 text-[12px] font-medium border border-[#E4E4E7] hover:border-[#09090B] bg-[#FFFFFF] text-[#09090B] rounded-[4px] shrink-0"
                    >
                      Load
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Inline Metadata Line */}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-mono text-[15px] font-medium text-[#09090B]">
            {activeFunctionName}()
          </h1>
          <p className="font-mono text-[12px] text-[#52525B] tabular-nums">
            Risk {activeRiskScore}/100
            {riskTags.length > 0 ? ` · ${riskTags.join(" · ")}` : ""}
          </p>
        </div>
      </div>

      {/* Mode 1: Intent Contract (2-column workspace) */}
      {engineMode === "contract" ? (
        <div className="space-y-6">
          {isCustomMode && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-mono text-[11px] text-[#52525B]">
                  {activeSourceFilePath}
                </label>
                <button
                  type="button"
                  onClick={rerunCustomProbes}
                  className="px-3 py-1 text-[12px] font-medium border border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#09090B] text-[#09090B] rounded-[4px]"
                >
                  Re-run probes
                </button>
              </div>
              <textarea
                rows={6}
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value)}
                className="w-full font-mono text-[12px] bg-[#09090B] text-[#E4E4E7] border border-[#27272A] rounded-[4px] p-3 focus:outline-none focus:border-[#52525B]"
              />
              {contractProbes[0]?.compileError && (
                <div className="flex items-center gap-2 text-[12px] font-mono text-[#09090B]">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
                  <span>{contractProbes[0].compileError}</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-8 items-start">
            {/* Left Column: 3 Edge-Case Probes as Clean Hairline Rows */}
            <div className="space-y-4 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-medium text-[#09090B]">
                  Edge-case probes
                </h2>
                <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                  {contractProbes.length} checks
                </span>
              </div>

              <div className="border-y border-[#E4E4E7] divide-y divide-[#E4E4E7]">
                {contractProbes.map((probe, idx) => {
                  const v = contractVerdicts[probe.probeId] || { verdict: "INTENDED" as const };
                  const isIntended = v.verdict === "INTENDED";
                  return (
                    <div key={probe.probeId} className="py-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[11px] text-[#52525B]">
                            <span
                              className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                                isIntended ? "bg-[#059669]" : "bg-[#DC2626]"
                              }`}
                            />
                            <span>
                              0{idx + 1} · {probe.categoryLabel}
                            </span>
                          </div>
                          <p className="text-[13px] leading-[1.5] text-[#52525B]">
                            {probe.description}
                          </p>
                        </div>

                        {/* Subtle Segmented Toggle */}
                        <div className="inline-flex self-start sm:self-auto border border-[#E4E4E7] bg-[#FFFFFF] p-0.5 rounded-[4px] shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setContractVerdicts((prev) => ({
                                ...prev,
                                [probe.probeId]: { ...prev[probe.probeId], verdict: "INTENDED" },
                              }))
                            }
                            className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[3px] transition-colors ${
                              isIntended
                                ? "bg-[#18181B] text-[#FFFFFF]"
                                : "text-[#52525B] hover:text-[#09090B]"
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
                            className={`px-2.5 py-1 text-[11.5px] font-medium rounded-[3px] transition-colors ${
                              !isIntended
                                ? "bg-[#18181B] text-[#FFFFFF]"
                                : "text-[#52525B] hover:text-[#09090B]"
                            }`}
                          >
                            Defect
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[12px] text-[#09090B] tabular-nums">
                        <span>
                          <span className="text-[#52525B]">input </span>
                          {probe.inputArgsJson}
                        </span>
                        <span className="text-[#A1A1AA]">-&gt;</span>
                        <span>
                          <span className="text-[#52525B]">observed </span>
                          {probe.actualOutputJson}
                        </span>
                        <span className="text-[11px] text-[#71717A]">
                          {probe.executionMs}ms
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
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
                            placeholder="Expected output (e.g. 80.80)"
                            className="sm:w-44 px-2.5 py-1.5 font-mono text-[12px] border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] placeholder:text-[#71717A] rounded-[4px] focus:outline-none focus:border-[#09090B]"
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
                          placeholder="Intent note"
                          className="flex-1 px-2.5 py-1.5 text-[12px] border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] placeholder:text-[#71717A] rounded-[4px] focus:outline-none focus:border-[#09090B]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleSaveContract}
                  className="inline-flex items-center gap-2 px-4 py-2 text-[12.5px] font-medium bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] rounded-[4px] transition-colors"
                >
                  {contractSaved ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Saved to Dashboard</span>
                    </>
                  ) : (
                    <span>Save Intent Contract</span>
                  )}
                </button>
                <Link
                  href="/dashboard"
                  className="text-[12px] text-[#52525B] hover:text-[#09090B] transition-colors"
                >
                  View Dashboard
                </Link>
              </div>
            </div>

            {/* Right Column: Tabbed Code Output with Single Copy Button */}
            <div className="border border-[#27272A] bg-[#09090B] rounded-[6px] overflow-hidden min-w-0 lg:sticky lg:top-20">
              <div className="px-4 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-4 font-mono text-[11.5px] min-w-0 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setContractTab("test")}
                    className={`pb-0.5 border-b whitespace-nowrap transition-colors ${
                      contractTab === "test"
                        ? "text-[#FFFFFF] border-[#FFFFFF]"
                        : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
                    }`}
                  >
                    {activeContractBaseName}.spar.test.ts
                  </button>
                  <button
                    type="button"
                    onClick={() => setContractTab("markdown")}
                    className={`pb-0.5 border-b whitespace-nowrap transition-colors ${
                      contractTab === "markdown"
                        ? "text-[#FFFFFF] border-[#FFFFFF]"
                        : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
                    }`}
                  >
                    PR Contract .md
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(contractTab === "test" ? generatedTest : generatedMarkdown)
                      .catch(() => {});
                    setCopiedOutput(true);
                    setTimeout(() => setCopiedOutput(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#27272A] bg-[#111113] hover:border-[#52525B] text-[#E4E4E7] font-mono text-[11px] rounded-[3px] shrink-0 transition-colors"
                >
                  {copiedOutput ? (
                    <>
                      <Check className="w-3 h-3 text-[#FFFFFF]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-[#A1A1AA]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <pre
                className={`p-4 font-mono text-[11px] leading-[1.65] text-[#E4E4E7] max-h-[540px] code-scroll ${
                  contractTab === "markdown"
                    ? "whitespace-pre-wrap break-words"
                    : "overflow-x-auto"
                }`}
              >
                <code>{contractTab === "test" ? generatedTest : generatedMarkdown}</code>
              </pre>
            </div>
          </div>
        </div>
      ) : (
        /* Mode 2: Boundary Spar (4-Step Mutation Drill) */
        <div className="space-y-6">
          {/* Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-[#E4E4E7] divide-y sm:divide-y-0 sm:divide-x divide-[#E4E4E7]">
            {[
              { n: 1, label: "Blind Oracle" },
              { n: 2, label: "Diagnose Mutant" },
              { n: 3, label: "Transfer Probe" },
              { n: 4, label: "Contract" },
            ].map((item) => {
              const active = step === item.n;
              const done = step > item.n;
              return (
                <div
                  key={item.n}
                  className="py-3 sm:px-4 first:sm:pl-0 flex items-center gap-2.5"
                >
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                      done
                        ? "bg-[#059669]"
                        : active
                        ? "bg-[#18181B]"
                        : "bg-[#D4D4D8]"
                    }`}
                  />
                  <span
                    className={`text-[12.5px] font-mono ${
                      active || done ? "text-[#09090B] font-medium" : "text-[#71717A]"
                    }`}
                  >
                    {item.n}. {item.label}
                  </span>
                </div>
              );
            })}
          </div>

          {apiError && (
            <div className="border border-[#E4E4E7] bg-[#FFFFFF] px-4 py-3 text-[12.5px] text-[#09090B] flex items-center gap-2.5 font-mono rounded-[4px]">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
              <span>{apiError}</span>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]">
                    Specify expected output from the signature alone.
                  </h2>
                  <p className="text-[13.5px] text-[#52525B]">
                    The implementation body stays hidden until the mutant runs.
                  </p>
                </div>

                {isCustomMode && (
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] text-[#52525B] block">
                      Source ({activeSourceFilePath})
                    </label>
                    <textarea
                      rows={7}
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value)}
                      className="w-full font-mono text-[12px] bg-[#09090B] text-[#E4E4E7] border border-[#27272A] rounded-[4px] p-3 focus:outline-none focus:border-[#52525B]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] text-[#52525B] block">
                      Input arguments
                    </label>
                    <input
                      type="text"
                      value={argsInput}
                      onChange={(e) => setArgsInput(e.target.value)}
                      className="w-full font-mono text-[13px] px-3 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] rounded-[4px] focus:outline-none focus:border-[#09090B]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-mono text-[11px] text-[#52525B] block">
                      Expected output
                    </label>
                    <input
                      type="text"
                      value={expectedInput}
                      onChange={(e) => setExpectedInput(e.target.value)}
                      className="w-full font-mono text-[13px] px-3 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] rounded-[4px] focus:outline-none focus:border-[#09090B]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRunOracle}
                  disabled={isExecuting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px] transition-colors disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{isExecuting ? "Running..." : "Run Oracle & Mutate AST"}</span>
                </button>
              </div>

              <div className="border border-[#27272A] bg-[#09090B] rounded-[6px] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#27272A] font-mono text-[11px] text-[#A1A1AA]">
                  {activeSourceFilePath} · signature only
                </div>
                <div className="p-4 space-y-3">
                  <pre className="font-mono text-[12.5px] leading-[1.55] text-[#FFFFFF] whitespace-pre-wrap break-words">
                    <code>{activeSignature}</code>
                  </pre>
                  <p className="text-[12px] leading-[1.6] text-[#A1A1AA] border-t border-[#27272A] pt-3">
                    <InlineCodeText
                      text="Executes the function via `/api/spar`, flips one relational operator (`>=` to `>`, `<=` to `<`) in the AST, and checks whether your oracle kills the mutant."
                      codeClassName="font-mono text-[11px] px-1 py-0.5 bg-[#111113] border border-[#27272A] text-[#E4E4E7] rounded-[2px]"
                    />
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#52525B]">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#059669]" />
                    <span>Baseline passed · Mutant killed</span>
                  </div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]">
                    Select the mutated line and restore the operator.
                  </h2>
                </div>
                <span className="inline-flex items-center gap-2 font-mono text-[11.5px] px-2.5 py-1 border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] rounded-[4px] self-start sm:self-center">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
                  mutant output: {JSON.stringify(serverData?.mutantActualOutput)}
                </span>
              </div>

              {serverData?.agentTrace && serverData.agentTrace.length > 0 && (
                <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] p-3.5 font-mono text-[11.5px] text-[#A1A1AA] space-y-1 overflow-x-auto code-scroll">
                  {serverData.agentTrace.map((line, i) => {
                    const masked = /Testing Candidate/i.test(line)
                      ? "[SaboteurAgent] Testing mutated boundary candidate against your oracle..."
                      : /KILLED/i.test(line)
                      ? "[SaboteurAgent] Candidate KILLED (oracle test failed). Select the faulty line and original operator below."
                      : /Defaulted to candidate/i.test(line)
                      ? "[SaboteurAgent] Selected a boundary candidate for interactive inspection below."
                      : line;
                    return (
                      <div key={i} className="leading-relaxed">
                        <InlineCodeText
                          text={masked}
                          codeClassName="px-1 py-0.5 bg-[#111113] border border-[#27272A] text-[#E4E4E7] rounded-[2px]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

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
                            ? "bg-[#18181B] text-[#FFFFFF] border-l-2 border-[#FFFFFF]"
                            : "text-[#E4E4E7] hover:bg-[#111113] border-l-2 border-transparent"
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
                  <label className="font-mono text-[11px] text-[#52525B] block">
                    Selected line
                  </label>
                  <div className="px-3 py-2 border border-[#E4E4E7] bg-[#FFFFFF] font-mono text-[12.5px] text-[#09090B] rounded-[4px]">
                    {selectedLine ? `Line ${selectedLine}` : "None"}
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="font-mono text-[11px] text-[#52525B] block">
                    Original operator
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[">=", ">", "<=", "<", "==="].map((op) => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setSelectedOperator(op)}
                        className={`px-3.5 py-2 font-mono text-[12.5px] border rounded-[4px] transition-colors ${
                          selectedOperator === op
                            ? "bg-[#18181B] border-[#18181B] text-[#FFFFFF]"
                            : "bg-[#FFFFFF] border-[#E4E4E7] text-[#09090B] hover:border-[#09090B]"
                        }`}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-mono text-[11px] text-[#52525B] block">
                  Why did this mutation break the boundary input?
                </label>
                <input
                  type="text"
                  value={diagnosticExplanation}
                  onChange={(e) => setDiagnosticExplanation(e.target.value)}
                  placeholder="Explain why the mutated condition broke the boundary test."
                  className="w-full px-3 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[13px] text-[#09090B] placeholder:text-[#71717A] rounded-[4px] focus:outline-none focus:border-[#09090B]"
                />
              </div>

              {stepError && (
                <div className="text-[12.5px] font-mono text-[#09090B] flex items-center gap-2">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
                  <span>{stepError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={resetDrill}
                  className="px-3.5 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[13px] text-[#52525B] hover:text-[#09090B] rounded-[4px]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSubmitDiagnosis}
                  disabled={isExecuting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px] disabled:opacity-50"
                >
                  <span>{isExecuting ? "Checking..." : "Check Diagnosis"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="max-w-2xl space-y-5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#52525B]">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#059669]" />
                  <span>Diagnosis approved ({serverData?.socraticEvaluation?.score ?? 92}/100)</span>
                </div>
                <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]">
                  Predict the output for an unseen boundary input.
                </h2>
                <p className="text-[13.5px] text-[#52525B]">
                  Float answers accept IEEE 754 epsilon tolerance (<code className="inline-code">|actual - expected| &lt; 1e-6</code>).
                </p>
              </div>

              <div className="bg-[#09090B] border border-[#27272A] text-[#E4E4E7] p-4 rounded-[4px] font-mono text-[13px] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">call</span>
                <code className="text-[#FFFFFF]">
                  {serverData?.activeFnName || activeFunctionName}(
                  {JSON.stringify(serverData?.transferProbe?.probeInput ?? []).slice(1, -1)})
                </code>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={transferAnswer}
                  onChange={(e) => setTransferAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleVerifyTransfer();
                  }}
                  placeholder="Enter expected output"
                  className="flex-1 font-mono text-[13px] px-3.5 py-2.5 border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] rounded-[4px] focus:outline-none focus:border-[#09090B]"
                />
                <button
                  type="button"
                  onClick={handleVerifyTransfer}
                  disabled={isExecuting}
                  className="px-5 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px] transition-colors disabled:opacity-50"
                >
                  {isExecuting ? "Verifying..." : "Verify & Lock"}
                </button>
              </div>

              {stepError && (
                <div className="text-[12.5px] font-mono text-[#09090B] flex items-center gap-2">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
                  <span>{stepError}</span>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E4E4E7]">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 font-mono text-[11px] text-[#52525B]">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#059669]" />
                    <span>Contract locked</span>
                  </div>
                  <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
                    Deterministic PR Intent Contract
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(contractSummaryMarkdown).catch(() => {});
                      setCopiedContract(true);
                      setTimeout(() => setCopiedContract(false), 1800);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4E7] bg-[#FFFFFF] text-[12px] font-medium text-[#09090B] hover:border-[#A1A1AA] rounded-[4px]"
                  >
                    {copiedContract ? <Check className="w-3.5 h-3.5 text-[#09090B]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedContract ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={downloadContract}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#18181B] text-[12px] font-medium text-[#FFFFFF] hover:bg-[#27272A] rounded-[4px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] p-4 font-mono text-[12px] text-[#E4E4E7] overflow-x-auto code-scroll">
                <pre className="whitespace-pre-wrap">{contractSummaryMarkdown}</pre>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={resetDrill}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[13px] text-[#09090B] hover:border-[#A1A1AA] rounded-[4px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Run another
                </button>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px]"
                >
                  <span>View in Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
