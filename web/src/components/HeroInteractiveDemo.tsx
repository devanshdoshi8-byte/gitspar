"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, X, ArrowRight } from "lucide-react";

type Decision = "defect" | "intended" | null;
type OutputTab = "vitest" | "lean4";

export function HeroInteractiveDemo() {
  const [decision, setDecision] = useState<Decision>("defect");
  const [outputTab, setOutputTab] = useState<OutputTab>("vitest");

  const vitestOutput =
    decision === "defect"
      ? `// billing/calculateTierDiscount.spar.test.ts
import { describe, it, expect } from "vitest";
import { calculateTierDiscount } from "./checkoutDiscount";

describe("Intent Contract: calculateTierDiscount", () => {
  it.fails("rounds student tier payout to cents", () => {
    const actual = calculateTierDiscount(101, true);
    // Observed: 80.80000000000001 (unrounded IEEE 754)
    expect(Math.abs(actual - 80.8)).toBeLessThan(1e-6);
    expect(actual).toBe(80.8);
  });
});`
      : `// billing/calculateTierDiscount.spar.test.ts
import { describe, it, expect } from "vitest";
import { calculateTierDiscount } from "./checkoutDiscount";

describe("Intent Contract: calculateTierDiscount", () => {
  it("accepts raw float at orderTotal = 101, isStudent = true", () => {
    const actual = calculateTierDiscount(101, true);
    expect(Math.abs(actual - 80.8)).toBeLessThan(1e-6);
  });
});`;

  const leanOutput =
    decision === "defect"
      ? `-- contracts/CheckoutDiscount.lean
def tierRate (total : Nat) (isStudent : Bool) : Nat :=
  if total >= 100 then
    if isStudent then 80 else 90
  else
    if isStudent then 95 else 100

theorem student_101_exact_cents :
  (101 * tierRate 101 true) = 8080 := by
  decide -- verified: 80.80 exact, no float drift`
      : `-- contracts/CheckoutDiscount.lean
def tierRate (total : Nat) (isStudent : Bool) : Nat :=
  if total >= 100 then
    if isStudent then 80 else 90
  else
    if isStudent then 95 else 100

theorem boundary_100_discount_active :
  tierRate 100 false = 90 := by
  decide -- owner confirmed inclusive >= 100 rule`;

  return (
    <div className="border border-[#E4E4E7] bg-[#FFFFFF] rounded-[6px] overflow-hidden">
      {/* Window Header */}
      <div className="px-4 py-2.5 border-b border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[11px] font-medium text-[#0A0A0A] truncate">
            examples/checkoutDiscount.ts
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#FFFFFF] border border-[#E4E4E7] text-[#52525B] shrink-0">
            AI diff
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#52525B] shrink-0 tabular-nums">
          risk 75/100
        </span>
      </div>

      {/* Diff Frame (Obsidian #09090B reserved for code) */}
      <div className="bg-[#09090B] text-[#E4E4E7] font-mono text-[12px] leading-[1.6] overflow-x-auto code-scroll">
        <div className="px-4 py-1.5 border-b border-[#27272A] text-[11px] text-[#A1A1AA] flex items-center justify-between gap-2 whitespace-nowrap">
          <span className="truncate">@@ -1,5 +1,8 @@ calculateTierDiscount</span>
          <span className="text-[#059669] shrink-0">ts-morph AST</span>
        </div>
        <div className="py-2.5 min-w-[460px] whitespace-pre">
          <div className="px-4 flex gap-3 text-[#A1A1AA]">
            <span className="w-5 text-right select-none text-[#52525B]">1</span>
            <span>export function calculateTierDiscount(orderTotal: number, isStudent: boolean) &#123;</span>
          </div>
          <div className="px-4 flex gap-3 bg-[#DC2626]/10 text-[#FCA5A5]">
            <span className="w-5 text-right select-none text-[#DC2626]">-</span>
            <span>  if (orderTotal &gt; 100) &#123;</span>
          </div>
          <div className="px-4 flex gap-3 bg-[#059669]/12 text-[#86EFAC]">
            <span className="w-5 text-right select-none text-[#059669]">+</span>
            <span>  if (orderTotal &gt;= 100) &#123;</span>
          </div>
          <div className="px-4 flex gap-3 text-[#E4E4E7]">
            <span className="w-5 text-right select-none text-[#52525B]">3</span>
            <span>    if (isStudent) return orderTotal * 0.8;</span>
          </div>
          <div className="px-4 flex gap-3 text-[#A1A1AA]">
            <span className="w-5 text-right select-none text-[#52525B]">4</span>
            <span>    return orderTotal * 0.9;</span>
          </div>
          <div className="px-4 flex gap-3 text-[#A1A1AA]">
            <span className="w-5 text-right select-none text-[#52525B]">5</span>
            <span>  &#125;</span>
          </div>
          <div className="px-4 flex gap-3 text-[#A1A1AA]">
            <span className="w-5 text-right select-none text-[#52525B]">6</span>
            <span>  return isStudent ? orderTotal * 0.95 : orderTotal;</span>
          </div>
        </div>
      </div>

      {/* Edge-Case Probe + 1-Click Human Intent Decision */}
      <div className="p-4 border-t border-[#E4E4E7] bg-[#FFFFFF] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#52525B]">
              [01] Edge-Case Probe
            </div>
            <div className="font-mono text-[12px] text-[#0A0A0A] tabular-nums">
              calculateTierDiscount(101, true) =&gt;{" "}
              <span className={decision === "defect" ? "text-[#DC2626] font-medium" : "text-[#059669] font-medium"}>
                80.80000000000001
              </span>
            </div>
          </div>
          <span
            className={`self-start sm:self-center font-mono text-[10px] px-2 py-0.5 border tabular-nums ${
              decision === "defect"
                ? "text-[#DC2626] border-[#DC2626]/30 bg-[#FEF2F2]"
                : "text-[#059669] border-[#059669]/30 bg-[#ECFDF5]"
            }`}
          >
            {decision === "defect" ? "FLAGGED DEFECT" : "CONFIRMED INTENT"}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#E4E4E7]">
          <span className="text-[12px] text-[#52525B]">
            Should unrounded IEEE 754 float reach checkout?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDecision("intended")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium border rounded-[4px] transition-colors ${
                decision === "intended"
                  ? "bg-[#059669] border-[#059669] text-[#FFFFFF]"
                  : "bg-[#FFFFFF] border-[#E4E4E7] text-[#0A0A0A] hover:border-[#059669]"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              Intended
            </button>
            <button
              type="button"
              onClick={() => setDecision("defect")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium border rounded-[4px] transition-colors ${
                decision === "defect"
                  ? "bg-[#DC2626] border-[#DC2626] text-[#FFFFFF]"
                  : "bg-[#FFFFFF] border-[#E4E4E7] text-[#0A0A0A] hover:border-[#DC2626]"
              }`}
            >
              <X className="w-3.5 h-3.5" />
              Defect
            </button>
          </div>
        </div>
      </div>

      {/* Compiled Output Frame */}
      <div className="border-t border-[#E4E4E7] bg-[#09090B]">
        <div className="px-4 py-2 border-b border-[#27272A] flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => setOutputTab("vitest")}
              className={`pb-0.5 transition-colors border-b ${
                outputTab === "vitest"
                  ? "text-[#FFFFFF] border-[#059669]"
                  : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
              }`}
            >
              .spar.test.ts
            </button>
            <button
              type="button"
              onClick={() => setOutputTab("lean4")}
              className={`pb-0.5 transition-colors border-b ${
                outputTab === "lean4"
                  ? "text-[#FFFFFF] border-[#059669]"
                  : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
              }`}
            >
              Lean 4 contract
            </button>
          </div>
          <span className="font-mono text-[10px] text-[#059669]">
            {decision === "defect" ? "caught before merge" : "locked"}
          </span>
        </div>
        <pre className="px-4 py-3 text-[11.5px] leading-[1.55] font-mono text-[#E4E4E7] overflow-x-auto code-scroll">
          <code>{outputTab === "vitest" ? vitestOutput : leanOutput}</code>
        </pre>
      </div>

      {/* Bottom Action Footer */}
      <div className="px-4 py-2.5 border-t border-[#E4E4E7] bg-[#FAFAFA] flex items-center justify-between text-[12px]">
        <span className="font-mono text-[11px] text-[#52525B]">
          Deterministic PR Intent Contract
        </span>
        <Link
          href="/demo"
          className="inline-flex items-center gap-1 font-medium text-[#0A0A0A] hover:text-[#059669] transition-colors"
        >
          <span>Run full probe</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
