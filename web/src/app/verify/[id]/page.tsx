"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { RotateCcw, ArrowRight } from "lucide-react";

interface VerificationItem {
  id: string;
  repo: string;
  author: string;
  prNumber: number;
  functionName: string;
  file: string;
  signature: string;
  mutatedLine: number;
  originalOp: string;
  mutatedOp: string;
  codeSnippet: string[];
  defaultArgs: string;
  expectedOutput: string;
  diffSha256?: string;
  signatureMode?: string;
}

const SAMPLE_PR_CHALLENGES: Record<string, VerificationItem> = {
  "GS-8901": {
    id: "GS-8901",
    repo: "devanshdoshi8-byte/gitspar",
    author: "contributor",
    prNumber: 42,
    functionName: "calculateTierDiscount",
    file: "examples/checkoutDiscount.ts",
    signature: "calculateTierDiscount(orderTotal: number, isStudent: boolean): number",
    mutatedLine: 2,
    originalOp: ">=",
    mutatedOp: ">",
    codeSnippet: [
      "export function calculateTierDiscount(orderTotal: number, isStudent: boolean): number {",
      "  if (orderTotal > 100) {",
      "    return orderTotal * 0.9;",
      "  }",
      "  return isStudent ? orderTotal * 0.95 : orderTotal;",
      "}",
    ],
    defaultArgs: "100, false",
    expectedOutput: "90",
  },
  "PR-1082": {
    id: "PR-1082",
    repo: "devanshdoshi8-byte/gitspar",
    author: "contributor",
    prNumber: 1082,
    functionName: "calculateTierDiscount",
    file: "examples/checkoutDiscount.ts",
    signature: "calculateTierDiscount(orderTotal: number, isStudent: boolean): number",
    mutatedLine: 2,
    originalOp: ">=",
    mutatedOp: ">",
    codeSnippet: [
      "export function calculateTierDiscount(orderTotal: number, isStudent: boolean): number {",
      "  if (orderTotal > 100) {",
      "    return orderTotal * 0.9;",
      "  }",
      "  return isStudent ? orderTotal * 0.95 : orderTotal;",
      "}",
    ],
    defaultArgs: "100, false",
    expectedOutput: "90",
  },
  "GS-8902": {
    id: "GS-8902",
    repo: "fintech-core/settlement-engine",
    author: "contributor",
    prNumber: 128,
    functionName: "verifySessionExpiry",
    file: "src/auth/session.ts",
    signature: "verifySessionExpiry(tokenIssuedAt: number, maxLifetime: number): boolean",
    mutatedLine: 2,
    originalOp: "<=",
    mutatedOp: "<",
    codeSnippet: [
      "export function verifySessionExpiry(tokenIssuedAt: number, maxLifetime: number): boolean {",
      "  if (Date.now() - tokenIssuedAt < maxLifetime) {",
      "    return true;",
      "  }",
      "  return false;",
      "}",
    ],
    defaultArgs: "1000, 1000",
    expectedOutput: "true",
  },
};

function sanitizeSnippetLine(line: string): string {
  return line
    .replace(/\/\/.*$/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .trimEnd();
}

export default function VerifyCleanRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const fallback: VerificationItem = SAMPLE_PR_CHALLENGES[id] || {
    id: id || "CUSTOM-VERIFY",
    repo: "devanshdoshi8-byte/gitspar",
    author: "contributor",
    prNumber: 99,
    functionName: "checkRateLimit",
    file: "src/rateLimiter.ts",
    signature: "checkRateLimit(currentRequests: number, maxAllowed: number): boolean",
    mutatedLine: 2,
    originalOp: "<=",
    mutatedOp: "<",
    codeSnippet: [
      "export function checkRateLimit(currentRequests: number, maxAllowed: number): boolean {",
      "  if (currentRequests < maxAllowed) {",
      "    return true;",
      "  }",
      "  return false;",
      "}",
    ],
    defaultArgs: "100, 100",
    expectedOutput: "true",
  };

  const [data, setData] = useState<VerificationItem>(fallback);
  const TOTAL_TIME = 60;
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [timerRunning, setTimerRunning] = useState(true);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [selectedOp, setSelectedOp] = useState<string>(">");
  const [explanation, setExplanation] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("gitspar_user_receipts");
      if (stored) {
        const list = JSON.parse(stored);
        if (Array.isArray(list)) {
          const match = list.find((item: Record<string, unknown>) => item.id === id);
          if (match) {
            setData({
              id: String(match.id),
              repo: String(match.repo || "local/working-tree"),
              author: String(match.contributor || "you"),
              prNumber: Number(match.prNumber || 1),
              functionName: String(match.assessedFunction || "assessedFunction"),
              file: String(match.filePath || "src/index.ts"),
              signature: String(
                match.functionSignature || `${String(match.assessedFunction || "fn")}(...)`
              ),
              mutatedLine: Number(match.mutatedLine || 2),
              originalOp: String(match.restoredOperator || ">="),
              mutatedOp: String(match.mutatedOperator || ">"),
              codeSnippet:
                Array.isArray(match.codeSnippet) && match.codeSnippet.length > 0
                  ? (match.codeSnippet as string[])
                  : fallback.codeSnippet,
              defaultArgs: String(match.defaultArgs || "100, false"),
              expectedOutput: String(match.expectedOutput || "90"),
              diffSha256: String(match.workingDiffSha256 || match.working_diff_sha256 || ""),
              signatureMode: String(match.signatureMode || "unsigned-sha256"),
            });
          }
        }
      }
    } catch {
      // Ignore storage read errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!timerRunning || timeLeft <= 0 || isCompleted) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimerRunning(false);
          setIsCompleted(true);
          setScore(25);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, timeLeft, isCompleted]);

  const handleSubmit = () => {
    if (!selectedLine) {
      setError("Select the faulty line in the code block before submitting.");
      return;
    }
    setError(null);
    setTimerRunning(false);
    setIsCompleted(true);

    let calculated = 50;
    if (selectedLine === data.mutatedLine) calculated += 30;
    if (selectedOp === data.originalOp) calculated += 10;
    if (explanation.trim().length >= 12) calculated += 10;
    setScore(calculated);
  };

  const reset = () => {
    setTimeLeft(TOTAL_TIME);
    setTimerRunning(true);
    setIsCompleted(false);
    setSelectedLine(null);
    setSelectedOp(">");
    setExplanation("");
    setScore(null);
    setError(null);
  };

  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E4E4E7]">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
            [ CLEAN-ROOM VERIFICATION ] · {data.id}
          </div>
          <h1 className="font-sans font-semibold text-[24px] sm:text-[28px] tracking-[-0.03em] text-[#09090B]">
            Diagnose {data.functionName}()
          </h1>
          <div className="font-mono text-[12px] text-[#52525B]">
            {data.repo} · {data.file}
          </div>
        </div>
        <div className="self-start sm:self-center inline-flex items-center gap-2 font-mono text-[13px] font-medium px-3 py-1.5 border border-[#E4E4E7] bg-[#FFFFFF] text-[#09090B] tabular-nums rounded-[4px]">
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full ${
              timeLeft > 15 ? "bg-[#16A34A]" : "bg-[#DC2626]"
            }`}
          />
          {timeLeft}s left
        </div>
      </div>

      {!isCompleted ? (
        <div className="space-y-6">
          {/* Oracle Expectation */}
          <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-5 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
              Oracle Specification
            </div>
            <div className="font-mono text-[12px] text-[#09090B]">
              {data.signature}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[12px]">
              <div className="p-3 border border-[#E4E4E7] bg-[#FAFAFA]">
                <div className="text-[10px] text-[#52525B]">INPUT</div>
                <div className="text-[#09090B] mt-0.5">{data.defaultArgs}</div>
              </div>
              <div className="p-3 border border-[#E4E4E7] bg-[#FAFAFA]">
                <div className="text-[10px] text-[#52525B]">EXPECTED OUTPUT</div>
                <div className="text-[#09090B] font-medium mt-0.5">{data.expectedOutput}</div>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 text-[12px] text-[#09090B] font-mono">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
              Vitest: FAIL against the mutated implementation below.
            </div>
          </div>

          {/* Code Block (All comments stripped so no answer leaks) */}
          <div className="bg-[#09090B] border border-[#27272A] rounded-[4px] overflow-hidden font-mono text-[12.5px]">
            <div className="px-4 py-2 border-b border-[#27272A] text-[11px] text-[#A1A1AA] flex items-center justify-between">
              <span>{data.file}</span>
              <span>Click the faulty line</span>
            </div>
            <div className="py-2 overflow-x-auto code-scroll">
              {data.codeSnippet.map((rawLine, idx) => {
                const lineNum = idx + 1;
                const active = selectedLine === lineNum;
                return (
                  <button
                    key={lineNum}
                    type="button"
                    onClick={() => setSelectedLine(lineNum)}
                    className={`w-full text-left flex items-center gap-4 px-4 py-1.5 transition-colors ${
                        active
                          ? "bg-[#18181B] text-[#FFFFFF] border-l-2 border-[#DC2626]"
                          : "text-[#E4E4E7] hover:bg-[#111113] border-l-2 border-transparent"
                    }`}
                  >
                    <span className="w-5 text-right select-none text-[#71717A] text-[11px] tabular-nums">
                      {lineNum}
                    </span>
                    <code className="whitespace-pre">{sanitizeSnippetLine(rawLine)}</code>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controls */}
          <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                  Selected Line
                </label>
                <div className="px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[12px] text-[#09090B]">
                  {selectedLine ? `Line ${selectedLine}` : "Click a line above"}
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                  Intended Operator
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[">=", ">", "<=", "<", "==="].map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => setSelectedOp(op)}
                      className={`px-3 py-1.5 font-mono text-[12px] border rounded-[3px] transition-colors ${
                        selectedOp === op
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
              <label className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B] block">
                Short Rationale
              </label>
              <input
                type="text"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Why does this operator fail the boundary input?"
                className="w-full px-3 py-2 border border-[#E4E4E7] bg-[#FFFFFF] text-[13px] text-[#09090B] placeholder:text-[#71717A] rounded-[4px] focus:outline-none focus:border-[#09090B]"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-[12px] text-[#09090B] font-mono">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DC2626] shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmit}
              className="w-full py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px] transition-colors"
            >
              Submit Diagnosis
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-[#E4E4E7] bg-[#FFFFFF] p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-[#E4E4E7] pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase text-[#52525B]">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                Challenge Complete
              </div>
              <h2 className="font-sans font-semibold text-[22px] tracking-[-0.02em] text-[#09090B]">
                Deterministic PR Intent Contract
              </h2>
              <p className="font-mono text-[12px] text-[#52525B] tabular-nums">
                Score: {score}/100 · Completed in {TOTAL_TIME - timeLeft}s
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E4E4E7] text-[12px] text-[#09090B] hover:bg-[#FAFAFA] rounded-[4px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>

          <div className="bg-[#09090B] text-[#E4E4E7] p-4 rounded-[4px] font-mono text-[12px] space-y-2">
            <div>
              <span className="text-[#71717A]">contract_id: </span>
              <span>{data.id}</span>
            </div>
            <div>
              <span className="text-[#71717A]">function: </span>
              <span>{data.functionName}</span>
            </div>
            <div>
              <span className="text-[#71717A]">mutated_line: </span>
            <span className="text-[#E4E4E7]">
              Line {data.mutatedLine} ({selectedLine === data.mutatedLine ? "matched" : `selected ${selectedLine}`})
            </span>
            </div>
            <div>
              <span className="text-[#71717A]">operator: </span>
            <span className="inline-flex items-center gap-1.5 text-[#E4E4E7]">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  selectedOp === data.originalOp ? "bg-[#16A34A]" : "bg-[#DC2626]"
                }`}
              />
              {selectedOp} (expected {data.originalOp})
            </span>
            </div>
            {data.diffSha256 && (
              <div className="break-all">
                <span className="text-[#71717A]">diff_sha256: </span>
                <span>{data.diffSha256}</span>
              </div>
            )}
            <div className="text-[#A1A1AA] pt-1">
              Note: Unsigned SHA-256 integrity digest recorded as a Deterministic PR Intent Contract.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium rounded-[4px]"
            >
              <span>Run Full Demo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2 border border-[#E4E4E7] bg-[#FFFFFF] hover:bg-[#FAFAFA] text-[#09090B] text-[13px] font-medium rounded-[4px]"
            >
              View Contracts
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
