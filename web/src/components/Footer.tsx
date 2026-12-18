import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#E4E4E7] bg-[#FAFAFA] text-[#52525B]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#E4E4E7]">
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-5 h-5 bg-[#0A0A0A] text-[#FFFFFF] font-mono text-[10px] font-semibold">
                GS
              </span>
              <span className="font-sans font-semibold text-[14px] text-[#0A0A0A]">
                GitSpar
              </span>
              <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                v0.3.0
              </span>
            </div>
            <p className="text-[13px] leading-relaxed max-w-md text-[#52525B]">
              Deterministic intent verification for AI-written TypeScript. Runs locally with AST mutation probes, Vitest regression output, and Lean 4 formal proof contracts.
            </p>
            <div className="flex items-center gap-2 pt-1 font-mono text-[12px]">
              <code className="px-2.5 py-1 bg-[#FFFFFF] border border-[#E4E4E7] text-[#0A0A0A] rounded-[3px]">
                npx gitspar
              </code>
              <code className="px-2.5 py-1 bg-[#FFFFFF] border border-[#E4E4E7] text-[#52525B] rounded-[3px]">
                MIT License
              </code>
            </div>
          </div>

          <div>
            <h4 className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#0A0A0A] mb-3">
              Product
            </h4>
            <ul className="space-y-2 text-[13px]">
              <li>
                <Link href="/demo" className="hover:text-[#0A0A0A] transition-colors">
                  Interactive Demo
                </Link>
              </li>
              <li>
                <Link href="/verify/GS-8901" className="hover:text-[#0A0A0A] transition-colors">
                  Verify Challenge (GS-8901)
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#0A0A0A] transition-colors">
                  Intent Contracts
                </Link>
              </li>
              <li>
                <Link href="/#benchmarks" className="hover:text-[#0A0A0A] transition-colors">
                  Benchmarks
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#0A0A0A] mb-3">
              Source
            </h4>
            <ul className="space-y-2 text-[13px]">
              <li>
                <a
                  href="https://github.com/devanshdoshi8-byte/gitspar"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#0A0A0A] transition-colors"
                >
                  GitHub Repository
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/devanshdoshi8-byte/gitspar/blob/master/ARCHITECTURE.md"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#0A0A0A] transition-colors"
                >
                  Architecture Notes
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/devanshdoshi8-byte/gitspar/blob/master/BENCHMARKS.md"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#0A0A0A] transition-colors"
                >
                  Benchmark Methodology
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12px] text-[#52525B]">
          <p>GitSpar. Open source under the MIT License.</p>
          <p className="font-mono text-[11px] tabular-nums">
            Deterministic PR Intent Contracts. Zero telemetry.
          </p>
        </div>
      </div>
    </footer>
  );
}
