"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/#architecture", label: "Architecture" },
  { href: "/#benchmarks", label: "Benchmarks" },
  { href: "/demo", label: "Live Demo" },
  { href: "/dashboard", label: "Contracts" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#E4E4E7] bg-[#FAFAFA]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-14 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="inline-flex items-center justify-center w-6 h-6 border border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF] font-mono text-[11px] font-semibold leading-none">
              GS
            </span>
            <span className="font-sans font-semibold text-[15px] tracking-[-0.02em] text-[#0A0A0A]">
              GitSpar
            </span>
            <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
              v0.3.0
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const isActive =
                link.href !== "/" &&
                !link.href.startsWith("/#") &&
                pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[13px] transition-colors ${
                    isActive
                      ? "text-[#0A0A0A] font-medium"
                      : "text-[#52525B] hover:text-[#0A0A0A]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden sm:flex items-center gap-3">
          <a
            href="https://github.com/devanshdoshi8-byte/gitspar"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 text-[13px] font-medium text-[#52525B] hover:text-[#0A0A0A] border border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#A1A1AA] transition-colors rounded-[4px]"
          >
            GitHub
          </a>
          <Link
            href="/demo"
            className="px-3.5 py-1.5 text-[13px] font-medium text-[#FFFFFF] bg-[#0A0A0A] hover:bg-[#27272A] transition-colors rounded-[4px]"
          >
            Try Live Demo
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="sm:hidden p-1.5 text-[#0A0A0A] border border-[#E4E4E7] bg-[#FFFFFF] rounded-[4px]"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="sm:hidden border-t border-[#E4E4E7] bg-[#FFFFFF] px-5 py-4 space-y-3">
          <div className="flex flex-col space-y-2.5">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-[14px] text-[#0A0A0A] py-1 border-b border-[#F4F4F5] last:border-b-0"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <a
              href="https://github.com/devanshdoshi8-byte/gitspar"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center px-3 py-2 text-[13px] font-medium text-[#0A0A0A] border border-[#E4E4E7] bg-[#FAFAFA] rounded-[4px]"
            >
              GitHub
            </a>
            <Link
              href="/demo"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center px-3 py-2 text-[13px] font-medium text-[#FFFFFF] bg-[#0A0A0A] rounded-[4px]"
            >
              Try Live Demo
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
