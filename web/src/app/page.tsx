"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, ArrowRight } from "lucide-react";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";
import { InlineCodeText } from "@/components/InlineCodeText";

const ARCHITECTURE_STEPS = [
  {
    index: "[01]",
    title: "Schema-Bound Edge Probing",
    summary:
      "Targets high-blast-radius billing, auth, and state logic where AI defects cluster. Synthesizes boundary thresholds, zero baselines, and floating-point edge cases directly from TypeScript signatures.",
    snippetLabel: "probe-target.ts",
    snippet: `targets: ["discount", "tax", "auth", "limit", "balance"]
vectors: [
  { args: [100, false], kind: "inclusive_boundary" },
  { args: [0, false],   kind: "zero_baseline" },
  { args: [101, true],  kind: "ieee754_float" },
]`,
  },
  {
    index: "[02]",
    title: "Un-Cheatable Human Intent Check",
    summary:
      "Asks one concrete business-intent question no LLM can guess from syntax alone. Hides the implementation body during the blind specification and mutates AST operators locally to verify comprehension.",
    snippetLabel: "blind-oracle.cli",
    snippet: `$ npx gitspar
fn    calculateTierDiscount(orderTotal, isStudent)
probe [100, false] => expected 90
mut   >= flipped to > on line 2 (Vitest: RED)
ask   Should orderTotal === 100 receive 10% off?`,
  },
  {
    index: "[03]",
    title: "Self-Hardening Output + Lean 4 Verification Moat",
    summary:
      "Compiles each human decision into a permanent `.spar.test.ts` regression test, records a deterministic SHA-256 PR Intent Contract, and pairs critical invariants with a Lean 4 formal proof contract.",
    snippetLabel: "contract-output",
    snippet: `out   checkoutDiscount.spar.test.ts  [locked]
hash  .gitspar/receipt.json          [sha256]
proof CheckoutDiscount.lean          [decide: ok]
ci    exit 0 (deterministic intent contract)`,
  },
];

const BENCHMARK_ROWS = [
  {
    metric: "Precision",
    gitspar: "94.4%",
    value: 94.4,
    baseline: "66.7%",
    baselineNote: "Code-visible LLM baseline",
  },
  {
    metric: "Recall",
    gitspar: "85.0%",
    value: 85.0,
    baseline: "66.7%",
    baselineNote: "Code-visible LLM baseline",
  },
  {
    metric: "F1 Score",
    gitspar: "89.5%",
    value: 89.5,
    baseline: "66.7%",
    baselineNote: "Code-visible LLM baseline",
  },
];

const FAQ_ITEMS = [
  {
    q: "How does GitSpar fit alongside Cursor, Copilot, or Claude Code?",
    a: "Those editors generate diffs quickly inside the IDE. GitSpar runs before push or in CI as a local verification gate. It probes the highest-risk functions in the diff, collects one human intent decision per edge case, and writes a permanent `.spar.test.ts` regression file.",
  },
  {
    q: "Why does GitSpar avoid plain conversational chat quizzes?",
    a: "A chat quiz can be pasted back into an LLM and answered in two seconds without verifying runtime behavior. GitSpar hides the body during oracle specification, flips relational AST operators (`>=` to `>`, `<=` to `<`) locally, and runs real assertions against the mutated function.",
  },
  {
    q: "What is a Deterministic PR Intent Contract?",
    a: "It is a JSON record binding your verified function behavior, edge-case decisions, and the SHA-256 hash of `git diff` against the merge base (`git merge-base origin/master HEAD`). If a single character changes after verification, the digest mismatch fails CI. When no external signing key is configured, it is honestly reported as an unsigned deterministic SHA-256 digest rather than a signed cryptographic certificate.",
  },
  {
    q: "Does GitSpar upload source code to an external cloud?",
    a: "No. AST parsing runs locally via `ts-morph` and the TypeScript compiler API, and tests execute inside your own Vitest runner or Node VM sandbox. There is zero telemetry and zero source upload.",
  },
];

export default function LandingPage() {
  const [copied, setCopied] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleCopy = () => {
    navigator.clipboard.writeText("npx gitspar");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[#FAFAFA] text-[#0A0A0A]">
      {/* Asymmetric 2-Column Hero */}
      <section className="border-b border-[#E4E4E7]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Copy Column */}
            <div className="lg:col-span-5 lg:pt-4 space-y-6">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
                <span className="inline-block w-1.5 h-1.5 bg-[#059669]" />
                <span>[ LOCAL AST VERIFICATION ]</span>
              </div>

              <h1 className="font-sans font-semibold text-[36px] sm:text-[48px] lg:text-[52px] leading-[1.06] tracking-[-0.03em] text-[#0A0A0A]">
                Catch silent AI bugs before you merge.
              </h1>

              <p className="text-[16px] leading-[1.6] text-[#52525B] max-w-[44ch]">
                GitSpar probes high-risk AI-written functions, asks one concrete intent question, and compiles your decision into a permanent Vitest regression test and Lean 4 contract.
              </p>

              {/* Copyable CLI Pill */}
              <div className="max-w-sm border border-[#E4E4E7] bg-[#FFFFFF] rounded-[4px] flex items-center justify-between pl-3.5 pr-1.5 py-1.5">
                <div className="flex items-center gap-2.5 font-mono text-[13px] min-w-0">
                  <span className="text-[#52525B] select-none">$</span>
                  <code className="text-[#0A0A0A] font-medium truncate">
                    npx gitspar
                  </code>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[11px] border border-[#E4E4E7] bg-[#FAFAFA] hover:bg-[#F4F4F5] text-[#0A0A0A] rounded-[3px] transition-colors shrink-0"
                  aria-label="Copy npx gitspar command"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#059669]" />
                      <span className="text-[#059669]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#52525B]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dual Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A0A0A] hover:bg-[#27272A] text-[#FFFFFF] text-[14px] font-medium rounded-[4px] transition-colors"
                >
                  <span>Try Live Demo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="https://github.com/devanshdoshi8-byte/gitspar"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#0A0A0A] border border-[#E4E4E7] hover:border-[#A1A1AA] text-[14px] font-medium rounded-[4px] transition-colors"
                >
                  <span>View GitHub</span>
                </a>
              </div>

              {/* Grounded Metadata Line */}
              <div className="pt-4 border-t border-[#E4E4E7] grid grid-cols-3 gap-4 font-mono">
                <div>
                  <div className="text-[18px] font-semibold text-[#0A0A0A] tabular-nums">
                    94.4%
                  </div>
                  <div className="text-[11px] text-[#52525B]">Precision</div>
                </div>
                <div>
                  <div className="text-[18px] font-semibold text-[#0A0A0A] tabular-nums">
                    89.5%
                  </div>
                  <div className="text-[11px] text-[#52525B]">F1 Score</div>
                </div>
                <div>
                  <div className="text-[18px] font-semibold text-[#0A0A0A] tabular-nums">
                    n = 40
                  </div>
                  <div className="text-[11px] text-[#52525B]">Finance suite</div>
                </div>
              </div>
            </div>

            {/* Right Interactive Product Window */}
            <div className="lg:col-span-7 min-w-0">
              <HeroInteractiveDemo />
            </div>
          </div>
        </div>
      </section>

      {/* Numbered 3-Step Architecture */}
      <section id="architecture" className="border-b border-[#E4E4E7] bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="max-w-2xl mb-12 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
              [ ARCHITECTURE ]
            </div>
            <h2 className="font-sans font-semibold text-[28px] sm:text-[36px] leading-[1.12] tracking-[-0.03em] text-[#0A0A0A]">
              Three deterministic stages from AI diff to locked contract.
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#52525B]">
              Runs locally against TypeScript ASTs and Vitest. No sign-in required to evaluate a change.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 border border-[#E4E4E7] divide-y lg:divide-y-0 lg:divide-x divide-[#E4E4E7]">
            {ARCHITECTURE_STEPS.map((step) => (
              <div
                key={step.index}
                className="flex flex-col justify-between bg-[#FFFFFF] p-6 sm:p-7 gap-6"
              >
                <div className="space-y-3">
                  <div className="font-mono text-[12px] font-medium text-[#059669] tabular-nums">
                    {step.index}
                  </div>
                  <h3 className="font-sans font-semibold text-[18px] tracking-[-0.02em] text-[#0A0A0A]">
                    {step.title}
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-[#52525B]">
                    <InlineCodeText text={step.summary} />
                  </p>
                </div>

                <div className="bg-[#09090B] rounded-[4px] overflow-hidden border border-[#27272A]">
                  <div className="px-3 py-1.5 border-b border-[#27272A] font-mono text-[10px] text-[#A1A1AA]">
                    {step.snippetLabel}
                  </div>
                  <pre className="p-3 font-mono text-[11px] leading-[1.55] text-[#E4E4E7] overflow-x-auto code-scroll">
                    <code>{step.snippet}</code>
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Benchmark Section */}
      <section id="benchmarks" className="border-b border-[#E4E4E7] bg-[#FAFAFA]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
                [ BENCHMARK ]
              </div>
              <h2 className="font-sans font-semibold text-[28px] sm:text-[36px] leading-[1.12] tracking-[-0.03em] text-[#0A0A0A]">
                Measured on a 40-function finance benchmark.
              </h2>
              <p className="text-[15px] leading-[1.6] text-[#52525B]">
                Evaluated against a standard code-visible LLM baseline on real boundary, rounding, and tier-logic defects, alongside a 15-developer pilot in Mumbai.
              </p>

              <div className="pt-4 border-t border-[#E4E4E7] space-y-2.5 text-[13px] text-[#52525B]">
                <div className="flex items-center justify-between font-mono">
                  <span>Benchmark corpus</span>
                  <span className="text-[#0A0A0A] font-medium tabular-nums">
                    40 finance functions
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono">
                  <span>Field pilot</span>
                  <span className="text-[#0A0A0A] font-medium tabular-nums">
                    15 developers (Mumbai)
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono">
                  <span>LLM baseline</span>
                  <span className="text-[#0A0A0A] font-medium tabular-nums">
                    66.7%
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 border border-[#E4E4E7] bg-[#FFFFFF]">
              <div className="px-5 py-3 border-b border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between font-mono text-[11px] text-[#52525B]">
                <span>FINANCE_BENCHMARK (n = 40)</span>
                <span>vs 66.7% LLM baseline</span>
              </div>

              <div className="divide-y divide-[#E4E4E7]">
                {BENCHMARK_ROWS.map((row) => (
                  <div key={row.metric} className="p-5 space-y-3">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="font-sans font-medium text-[15px] text-[#0A0A0A]">
                        {row.metric}
                      </span>
                      <div className="flex items-baseline gap-3 font-mono tabular-nums">
                        <span className="text-[12px] text-[#52525B]">
                          baseline {row.baseline}
                        </span>
                        <span className="text-[22px] font-semibold text-[#059669]">
                          {row.gitspar}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="w-full h-2.5 bg-[#F4F4F5] overflow-hidden">
                        <div
                          className="h-full bg-[#059669]"
                          style={{ width: `${row.value}%` }}
                        />
                      </div>
                      <div className="w-full h-1.5 bg-[#F4F4F5] overflow-hidden">
                        <div
                          className="h-full bg-[#A1A1AA]"
                          style={{ width: "66.7%" }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-5 py-3 border-t border-[#E4E4E7] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#52525B]">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#059669]" />
                    GitSpar
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-1.5 bg-[#A1A1AA]" />
                    Code-visible LLM baseline (66.7%)
                  </span>
                </div>
                <a
                  href="https://github.com/devanshdoshi8-byte/gitspar/blob/master/BENCHMARKS.md"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0A0A0A] underline underline-offset-4 hover:text-[#059669]"
                >
                  Read methodology
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Matrix */}
      <section className="border-b border-[#E4E4E7] bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="max-w-2xl mb-10 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
              [ COMPARISON ]
            </div>
            <h2 className="font-sans font-semibold text-[28px] sm:text-[32px] leading-[1.15] tracking-[-0.03em] text-[#0A0A0A]">
              Deterministic execution versus text-only review.
            </h2>
          </div>

          <div className="overflow-x-auto border border-[#E4E4E7]">
            <table className="w-full text-left border-collapse text-[13px] min-w-[640px]">
              <thead>
                <tr className="border-b border-[#E4E4E7] bg-[#FAFAFA] font-mono text-[11px] uppercase tracking-[0.05em] text-[#52525B]">
                  <th className="py-3 px-4 font-medium">Dimension</th>
                  <th className="py-3 px-4 font-medium text-[#0A0A0A] border-x border-[#E4E4E7] bg-[#FFFFFF]">
                    GitSpar
                  </th>
                  <th className="py-3 px-4 font-medium">LLM Chat Quiz</th>
                  <th className="py-3 px-4 font-medium">Manual PR Approval</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] text-[#52525B]">
                <tr>
                  <td className="py-3.5 px-4 font-medium text-[#0A0A0A]">
                    Verification mechanism
                  </td>
                  <td className="py-3.5 px-4 text-[#059669] font-medium border-x border-[#E4E4E7]">
                    AST mutation + Vitest + Lean 4 contract
                  </td>
                  <td className="py-3.5 px-4">Multiple-choice text prompt</td>
                  <td className="py-3.5 px-4">Visual scan of diff lines</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-medium text-[#0A0A0A]">
                    Copy-paste LLM bypass
                  </td>
                  <td className="py-3.5 px-4 text-[#059669] font-medium border-x border-[#E4E4E7]">
                    Blocked by blind oracle + mutant check
                  </td>
                  <td className="py-3.5 px-4 text-[#DC2626]">
                    Vulnerable (paste prompt to LLM)
                  </td>
                  <td className="py-3.5 px-4">Not applicable</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-medium text-[#0A0A0A]">
                    PR artifact
                  </td>
                  <td className="py-3.5 px-4 text-[#0A0A0A] border-x border-[#E4E4E7]">
                    <InlineCodeText text="Deterministic PR Intent Contract + `.spar.test.ts`" />
                  </td>
                  <td className="py-3.5 px-4">Informational comment</td>
                  <td className="py-3.5 px-4">Approve button click</td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-medium text-[#0A0A0A]">
                    Runtime location
                  </td>
                  <td className="py-3.5 px-4 text-[#0A0A0A] border-x border-[#E4E4E7]">
                    <InlineCodeText text="Local (`npx gitspar`)" />
                  </td>
                  <td className="py-3.5 px-4">Third-party API server</td>
                  <td className="py-3.5 px-4">Browser UI</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Technical FAQ */}
      <section className="border-b border-[#E4E4E7] bg-[#FAFAFA]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
                [ FAQ ]
              </div>
              <h2 className="font-sans font-semibold text-[26px] tracking-[-0.03em] text-[#0A0A0A]">
                Technical details.
              </h2>
            </div>

            <div className="lg:col-span-8 border border-[#E4E4E7] bg-[#FFFFFF] divide-y divide-[#E4E4E7]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#FAFAFA] transition-colors"
                    >
                      <span className="font-sans font-medium text-[15px] text-[#0A0A0A]">
                        {item.q}
                      </span>
                      <span className="font-mono text-[14px] text-[#52525B] shrink-0">
                        {isOpen ? "-" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-[14px] leading-[1.65] text-[#52525B]">
                        <InlineCodeText text={item.a} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Action Band */}
      <section className="bg-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 sm:py-16 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-sans font-semibold text-[24px] tracking-[-0.03em] text-[#0A0A0A]">
              Run a full verification loop in under 30 seconds.
            </h2>
            <p className="text-[14px] text-[#52525B]">
              No login required. Inspect the mutated function, verify the counterfactual probe, and lock a contract.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A0A0A] hover:bg-[#27272A] text-[#FFFFFF] text-[14px] font-medium rounded-[4px] transition-colors"
            >
              <span>Try Live Demo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#0A0A0A] border border-[#E4E4E7] hover:border-[#A1A1AA] text-[14px] font-medium rounded-[4px] transition-colors"
            >
              <span>View Contracts</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
