"use client";

import { useState } from "react";

type Verdict = "defect" | "intended";
type OutputTab = "vitest" | "lean4";

const DIFF_LINES = [
  { num: "01", kind: "ctx", code: "export function calculateTierDiscount(" },
  { num: "02", kind: "ctx", code: "  orderTotal: number, isStudent: boolean" },
  { num: "03", kind: "ctx", code: "): number {" },
  { num: "04", kind: "del", code: "- if (orderTotal > 100) {" },
  { num: "05", kind: "add", code: "+ if (orderTotal >= 100) {" },
  { num: "06", kind: "ctx", code: "    return isStudent ? orderTotal * 0.8 : orderTotal * 0.9;" },
  { num: "07", kind: "ctx", code: "  }" },
  { num: "08", kind: "ctx", code: "  return orderTotal;" },
  { num: "09", kind: "ctx", code: "}" },
] as const;

export function HeroInteractiveDemo() {
  const [verdict, setVerdict] = useState<Verdict>("defect");
  const [outputTab, setOutputTab] = useState<OutputTab>("vitest");

  const vitestSnippet =
    verdict === "defect"
      ? `import { describe, it, expect } from 'vitest';
import { calculateTierDiscount } from './checkoutDiscount.js';

describe('Intent Contract: calculateTierDiscount()', () => {
  // Boundary regression: orderTotal === 100 must get 10% tier
  it.fails('contract #1 [DEFECT]: mutant > skips 100 tier', () => {
    // Mutated output: 100 | Intended output: 90
    const result = calculateTierDiscount(100, false);
    expect(result).toEqual(90);
  });
});`
      : `import { describe, it, expect } from 'vitest';
import { calculateTierDiscount } from './checkoutDiscount.js';

describe('Intent Contract: calculateTierDiscount()', () => {
  it('contract #1 [INTENDED]: >= 100 applies 10% tier', () => {
    // Observed: 90
    const result = calculateTierDiscount(100, false);
    expect(result).toEqual(90);
  });
});`;

  const leanSnippet =
    verdict === "defect"
      ? `-- GitSpar Formal Contract (R&D: cents model)
def tierDiscountCents (total : Nat) (student : Bool) : Nat :=
  if total >= 10000 then
    if student then (total * 80) / 100 else (total * 90) / 100
  else total

-- Obligated by boundary diff (orderTotal >= 100)
theorem discount_100_inclusive_tier :
    tierDiscountCents 10000 false = 9000 := by
  decide`
      : `-- GitSpar Formal Contract (R&D: boundary invariant)
def tierDiscountCents (total : Nat) (student : Bool) : Nat :=
  if total >= 10000 then
    if student then (total * 80) / 100 else (total * 90) / 100
  else total

-- Confirmed inclusive boundary at orderTotal >= 100
theorem discount_threshold_monotone :
    tierDiscountCents 10000 false = 9000 := by
  decide`;

  return (
    <div className="border border-[#27272A] bg-[#09090B] rounded-[6px] overflow-hidden min-w-0">
      {/* Top Bar */}
      <div className="px-4 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-2 font-mono text-[11px] text-[#A1A1AA]">
        <span className="truncate text-[#E4E4E7]">examples/checkoutDiscount.ts</span>
        <span className="shrink-0 tabular-nums text-[#71717A]">
          risk 90/100
        </span>
      </div>

      {/* Realistic AI Diff Block */}
      <div className="py-2 font-mono text-[11.5px] leading-[1.6] overflow-x-auto code-scroll border-b border-[#27272A]">
        {DIFF_LINES.map((line) => {
          const isAdd = line.kind === "add";
          const isDel = line.kind === "del";
          return (
            <div
              key={line.num}
              className={`flex px-4 whitespace-pre ${
                isAdd
                  ? "bg-[#059669]/15 text-[#A7F3D0] border-l-2 border-[#059669]"
                  : isDel
                  ? "bg-[#DC2626]/15 text-[#FECACA] border-l-2 border-[#DC2626]"
                  : "text-[#D4D4D8] border-l-2 border-transparent"
              }`}
            >
              <span className="w-7 shrink-0 select-none text-[#52525B] tabular-nums">
                {line.num}
              </span>
              <code>{line.code}</code>
            </div>
          );
        })}
      </div>

      {/* Edge-Case Probe + 1-Click Human Intent Decision */}
      <div className="px-4 py-3 border-b border-[#27272A] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#111113]">
        <div className="font-mono text-[11.5px] min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 text-[#A1A1AA] text-[10.5px] uppercase tracking-[0.06em]">
            <span
              className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                verdict === "defect" ? "bg-[#DC2626]" : "bg-[#059669]"
              }`}
            />
            <span>boundary probe #1</span>
          </div>
          <div className="text-[#FFFFFF] tabular-nums break-all">
            calculateTierDiscount(100, false){" "}
            <span className="text-[#71717A]">=&gt;</span>{" "}
            <span className={verdict === "defect" ? "text-[#FCA5A5]" : "text-[#6EE7B7]"}>
              {verdict === "defect" ? "100 (mutant >)" : "90 (>= 100)"}
            </span>
          </div>
        </div>

        <div className="inline-flex self-start sm:self-auto shrink-0 border border-[#27272A] rounded-[4px] p-0.5 bg-[#09090B]">
          <button
            type="button"
            onClick={() => setVerdict("intended")}
            className={`px-2.5 py-1 font-mono text-[11px] rounded-[3px] transition-colors ${
              verdict === "intended"
                ? "bg-[#FFFFFF] text-[#09090B] font-medium"
                : "text-[#A1A1AA] hover:text-[#FFFFFF]"
            }`}
          >
            Intended
          </button>
          <button
            type="button"
            onClick={() => setVerdict("defect")}
            className={`px-2.5 py-1 font-mono text-[11px] rounded-[3px] transition-colors ${
              verdict === "defect"
                ? "bg-[#FFFFFF] text-[#09090B] font-medium"
                : "text-[#A1A1AA] hover:text-[#FFFFFF]"
            }`}
          >
            Defect
          </button>
        </div>
      </div>

      {/* Compiled Output Tabs: .spar.test.ts | Lean 4 Proof */}
      <div className="px-4 py-2 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 font-mono text-[11px]">
        <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <button
            type="button"
            onClick={() => setOutputTab("vitest")}
            className={`pb-0.5 border-b transition-colors ${
              outputTab === "vitest"
                ? "text-[#FFFFFF] border-[#FFFFFF]"
                : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
            }`}
          >
            checkoutDiscount.spar.test.ts
          </button>
          <button
            type="button"
            onClick={() => setOutputTab("lean4")}
            className={`pb-0.5 border-b transition-colors ${
              outputTab === "lean4"
                ? "text-[#FFFFFF] border-[#FFFFFF]"
                : "text-[#71717A] border-transparent hover:text-[#D4D4D8]"
            }`}
          >
            intent_contract.lean (R&amp;D)
          </button>
        </div>
        <span className="inline-flex items-center gap-1.5 shrink-0 text-[#A1A1AA]">
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full ${
              verdict === "defect" ? "bg-[#DC2626]" : "bg-[#059669]"
            }`}
          />
          {verdict === "defect" ? "Defect locked" : "Verified"}
        </span>
      </div>

      <pre className="p-4 font-mono text-[11px] leading-[1.6] text-[#E4E4E7] overflow-x-auto code-scroll">
        <code>{outputTab === "vitest" ? vitestSnippet : leanSnippet}</code>
      </pre>
    </div>
  );
}
