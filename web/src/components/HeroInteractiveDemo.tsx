"use client";

import { useState } from "react";

type Verdict = "defect" | "intended";

export function HeroInteractiveDemo() {
  const [verdict, setVerdict] = useState<Verdict>("defect");

  const testSnippet =
    verdict === "defect"
      ? `import { describe, it, expect } from 'vitest';
import { calculateTierDiscount } from './checkoutDiscount.js';

describe('Intent Contract: calculateTierDiscount()', () => {
  it.fails('contract #3 [DEFECT]: round student payout (TODO: fix floating-point rounding)', () => {
    // Observed: 80.80000000000001
    // Expected: 80.8
    const result = calculateTierDiscount(...([101, true] as any));
    expect(result).toBeCloseTo(80.8, 4);
  });
});`
      : `import { describe, it, expect } from 'vitest';
import { calculateTierDiscount } from './checkoutDiscount.js';

describe('Intent Contract: calculateTierDiscount()', () => {
  it('contract #3 [INTENDED]: allow raw IEEE-754 float at [101, true]', () => {
    // Observed: 80.80000000000001
    const result = calculateTierDiscount(...([101, true] as any));
    expect(result).toBeCloseTo(80.8, 4);
  });
});`;

  return (
    <div className="border border-[#27272A] bg-[#09090B] rounded-[6px] overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#27272A]">
      {/* Left Pane: 25-second Intent Contract Terminal */}
      <div className="flex flex-col min-w-0">
        <div className="px-4 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-2 font-mono text-[11px] text-[#A1A1AA]">
          <span className="truncate">terminal · 25s intent contract</span>
          <span className="text-[#71717A] shrink-0 tabular-nums">risk 90/100</span>
        </div>

        <div className="p-4 sm:p-5 font-mono text-[12px] leading-[1.65] text-[#D4D4D8] space-y-4 flex-1">
          <div className="space-y-1">
            <div className="text-[#71717A]">$ npx gitspar examples/checkoutDiscount.ts</div>
            <div className="text-[#A1A1AA]">
              Target: <span className="text-[#FFFFFF]">calculateTierDiscount(orderTotal, isStudent)</span>
            </div>
            <div className="text-[#71717A]">
              Probed 3 edge cases in 1.4ms
            </div>
          </div>

          <div className="border-t border-[#27272A] pt-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] text-[#A1A1AA]">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${
                  verdict === "defect" ? "bg-[#DC2626]" : "bg-[#16A34A]"
                }`}
              />
              <span>probe #3 · floating-point precision</span>
            </div>
            <div className="text-[#FFFFFF] whitespace-pre-wrap break-words">
              calculateTierDiscount(101, true)
            </div>
            <div className="text-[#A1A1AA] tabular-nums">
              =&gt; <span className="text-[#FFFFFF]">80.80000000000001</span>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] text-[#71717A]">Owner verdict:</span>
            <div className="inline-flex border border-[#27272A] rounded-[4px] p-0.5 bg-[#111113]">
              <button
                type="button"
                onClick={() => setVerdict("intended")}
                className={`px-2.5 py-1 text-[11px] rounded-[3px] transition-colors ${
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
                className={`px-2.5 py-1 text-[11px] rounded-[3px] transition-colors ${
                  verdict === "defect"
                    ? "bg-[#FFFFFF] text-[#09090B] font-medium"
                    : "text-[#A1A1AA] hover:text-[#FFFFFF]"
                }`}
              >
                Defect
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Pane: Locked .spar.test.ts Output */}
      <div className="flex flex-col min-w-0">
        <div className="px-4 py-2.5 border-b border-[#27272A] flex items-center justify-between gap-2 font-mono text-[11px] text-[#A1A1AA]">
          <span className="truncate text-[#FFFFFF]">checkoutDiscount.spar.test.ts</span>
          <span className="inline-flex items-center gap-1.5 shrink-0 text-[#A1A1AA]">
            <span
              className={`inline-block w-1.5 h-1.5 rounded-full ${
                verdict === "defect" ? "bg-[#DC2626]" : "bg-[#16A34A]"
              }`}
            />
            {verdict === "defect" ? "Defect locked" : "Intended locked"}
          </span>
        </div>

        <pre className="p-4 sm:p-5 font-mono text-[11.5px] leading-[1.65] text-[#E4E4E7] overflow-x-auto code-scroll flex-1">
          <code>{testSnippet}</code>
        </pre>
      </div>
    </div>
  );
}
