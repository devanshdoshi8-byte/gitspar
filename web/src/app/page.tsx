import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";
import { CliCopyPill } from "@/components/CliCopyPill";

const STEPS = [
  {
    code: "[01]",
    title: "Schema-Bound Edge Probing",
    description:
      "Targets high-blast-radius billing, auth, and state logic where silent AI defects cluster, synthesizing type-valid boundary, nullish, and precision probes.",
  },
  {
    code: "[02]",
    title: "Human Intent Check",
    description:
      "Shows one concrete observed output and asks a business-rule question that requires human judgment.",
  },
  {
    code: "[03]",
    title: "Self-Hardening Tests (Live) + Lean 4 (R&D)",
    description:
      "Live today in v0.3.0: permanent .spar.test.ts Vitest regression locks and repo-level heatmaps with zero individual developer surveillance. Active R&D: Lean 4 formal proofs for the top 1% to 5% pure financial, auth, and state invariants.",
  },
];

const BENCHMARK_ROWS = [
  { metric: "Precision", gitspar: "94.4%", baseline: "66.7%", delta: "+27.7 pts" },
  { metric: "Recall", gitspar: "85.0%", baseline: "66.7%", delta: "+18.3 pts" },
  { metric: "F1 Score", gitspar: "89.5%", baseline: "66.7%", delta: "+22.8 pts" },
];

export default function LandingPage() {
  return (
    <div className="bg-[#FAFAFA] text-[#0A0A0A]">
      {/* Asymmetric 2-Column Hero */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-6 lg:pt-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
              [ GITSPAR ] · Intent Verification Gate
            </div>

            <h1 className="font-sans font-semibold text-[36px] sm:text-[46px] leading-[1.06] tracking-[-0.03em] text-[#0A0A0A]">
              Verify AI code before it merges.
            </h1>

            <p className="text-[15.5px] leading-[1.6] text-[#52525B] max-w-[42ch]">
              GitSpar probes high-risk AI diffs for silent edge-case bugs, asks one business-intent check, and locks permanent regression tests.
            </p>

            <div>
              <CliCopyPill command="npx gitspar" />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-[#FFFFFF] text-[13.5px] font-medium rounded-[4px] transition-colors"
              >
                <span>Try Live Demo</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="https://github.com/devanshdoshi8-byte/gitspar"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFFFFF] hover:bg-[#F4F4F5] text-[#0A0A0A] border border-[#E4E4E7] hover:border-[#A1A1AA] text-[13.5px] font-medium rounded-[4px] transition-colors"
              >
                <span>View GitHub</span>
              </a>
            </div>
          </div>

          {/* Right Column: Real Product Diff + Probe + Compiled Output */}
          <div className="lg:col-span-7 min-w-0">
            <HeroInteractiveDemo />
          </div>
        </div>
      </section>

      {/* Numbered 3-Step Architecture */}
      <section className="max-w-6xl mx-auto px-6 py-12 sm:py-16">
        <div className="border-t border-[#E4E4E7] pt-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <h2 className="font-sans font-semibold text-[22px] sm:text-[26px] tracking-[-0.025em] text-[#0A0A0A]">
              How it works
            </h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
              Local-first · Zero cloud upload
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-b border-[#E4E4E7] divide-y md:divide-y-0 md:divide-x divide-[#E4E4E7]">
            {STEPS.map((step) => (
              <div key={step.code} className="py-7 md:px-6 first:md:pl-0 last:md:pr-0 space-y-3">
                <div className="font-mono text-[12px] font-medium text-[#059669] tabular-nums">
                  {step.code}
                </div>
                <h3 className="font-sans font-semibold text-[16px] tracking-[-0.015em] text-[#0A0A0A]">
                  {step.title}
                </h3>
                <p className="text-[14px] leading-[1.6] text-[#52525B]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Benchmark Section */}
      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="border-t border-[#E4E4E7] pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#52525B]">
              [ BENCHMARK ] · 40-Function Finance Suite
            </div>
            <h2 className="font-sans font-semibold text-[22px] sm:text-[26px] tracking-[-0.025em] text-[#0A0A0A]">
              Measured against code-visible LLM review
            </h2>
            <p className="text-[14px] leading-[1.6] text-[#52525B] max-w-[44ch]">
              Tested on a 40-function finance benchmark and a 15-developer pilot in Mumbai.{" "}
              <a
                href="https://github.com/devanshdoshi8-byte/gitspar/tree/master/benchmarks"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0A0A0A] underline underline-offset-4 hover:text-[#059669]"
              >
                Inspect raw benchmarks
              </a>
              .
            </p>
          </div>

          <div className="lg:col-span-7 border border-[#E4E4E7] bg-[#FFFFFF] rounded-[4px] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E4E7] font-mono text-[11px] uppercase tracking-[0.06em] text-[#52525B]">
                  <th className="py-3 px-4 font-medium">Metric</th>
                  <th className="py-3 px-4 font-medium text-[#0A0A0A]">GitSpar</th>
                  <th className="py-3 px-4 font-medium">LLM Baseline</th>
                  <th className="py-3 px-4 font-medium text-right">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4E7] font-mono text-[13px] tabular-nums">
                {BENCHMARK_ROWS.map((row) => (
                  <tr key={row.metric}>
                    <td className="py-3.5 px-4 font-sans text-[13.5px] font-medium text-[#0A0A0A]">
                      {row.metric}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#059669]">
                      {row.gitspar}
                    </td>
                    <td className="py-3.5 px-4 text-[#52525B]">
                      {row.baseline}
                    </td>
                    <td className="py-3.5 px-4 text-right text-[12px] text-[#52525B]">
                      {row.delta}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-3.5 px-4 font-sans text-[13.5px] font-medium text-[#0A0A0A]">
                    Field Pilot
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[#0A0A0A]" colSpan={2}>
                    15-developer Mumbai pilot
                  </td>
                  <td className="py-3.5 px-4 text-right text-[12px] text-[#52525B]">
                    Recorded cohort
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
