import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";

const STEPS = [
  {
    number: "1. Score diff risk",
    description:
      "Parse TypeScript diffs locally and rank functions by boundary operators, financial keywords, branching, and missing specs.",
  },
  {
    number: "2. Confirm edge cases",
    description:
      "Run concrete threshold, zero-baseline, and floating-point probes against each function and mark observed outputs as Intended or Defect.",
  },
  {
    number: "3. Lock regression tests",
    description:
      "Compile decisions into a permanent .spar.test.ts Vitest file and a concise PR Intent Contract markdown table.",
  },
];

export default function LandingPage() {
  return (
    <div className="bg-[#FAFAFA] text-[#09090B]">
      {/* Hero Section */}
      <section className="max-w-5xl mx-auto px-6 py-12 sm:py-16 space-y-10">
        <div className="max-w-3xl space-y-5">
          <h1 className="font-sans font-semibold text-[34px] sm:text-[48px] leading-[1.08] tracking-[-0.03em] text-[#09090B]">
            Verify AI code before it merges.
          </h1>
          <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#52525B] max-w-[50ch]">
            Probe high-risk AI-written functions, confirm edge-case intent in 25 seconds, and lock Vitest regression tests.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/demo"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[14px] font-medium rounded-[4px] transition-colors"
            >
              <span>Try Interactive Demo</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href="https://github.com/devanshdoshi8-byte/gitspar"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#09090B] border border-[#E4E4E7] hover:border-[#A1A1AA] text-[14px] font-medium rounded-[4px] transition-colors"
            >
              <span>View on GitHub</span>
            </a>
          </div>
        </div>

        {/* Side-by-side Code / Terminal Preview */}
        <HeroInteractiveDemo />
      </section>

      {/* 3-Column Hairline Grid */}
      <section className="max-w-5xl mx-auto px-6 pb-20">
        <div className="border-t border-[#E4E4E7] pt-12 grid grid-cols-1 md:grid-cols-3 gap-10">
          {STEPS.map((step) => (
            <div key={step.number} className="space-y-2.5">
              <h2 className="font-sans font-semibold text-[15px] tracking-[-0.01em] text-[#09090B]">
                {step.number}
              </h2>
              <p className="text-[14px] leading-[1.6] text-[#52525B]">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
