"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Copy, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/demo", label: "Demo", external: false },
  { href: "/dashboard", label: "Dashboard", external: false },
  {
    href: "https://github.com/devanshdoshi8-byte/gitspar",
    label: "GitHub",
    external: true,
  },
];

export function Navbar() {
  const pathname = usePathname();
  const [copied, setCopied] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText("npx gitspar").catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#E4E4E7] bg-[#FAFAFA]">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center justify-center w-6 h-6 bg-[#18181B] text-[#FFFFFF] font-mono text-[10px] font-semibold leading-none rounded-[4px]">
              GS
            </span>
            <span className="font-sans font-semibold text-[15px] tracking-[-0.02em] text-[#09090B]">
              GitSpar
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              if (link.external) {
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] text-[#52525B] hover:text-[#09090B] transition-colors"
                  >
                    {link.label}
                  </a>
                );
              }
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-[13px] transition-colors ${
                    isActive
                      ? "text-[#09090B] font-medium"
                      : "text-[#52525B] hover:text-[#09090B]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy npx gitspar command"
          className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 border border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#A1A1AA] rounded-[4px] font-mono text-[12px] text-[#09090B] transition-colors"
        >
          <span className="text-[#52525B] select-none">$</span>
          <span>npx gitspar</span>
          {copied ? (
            <Check className="w-3.5 h-3.5 text-[#09090B]" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-[#52525B]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="sm:hidden p-1.5 text-[#09090B] border border-[#E4E4E7] bg-[#FFFFFF] rounded-[4px]"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="sm:hidden border-t border-[#E4E4E7] bg-[#FFFFFF] px-6 py-4 space-y-3">
          <div className="flex flex-col space-y-2.5">
            {NAV_LINKS.map((link) =>
              link.external ? (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="text-[14px] text-[#09090B] py-1 border-b border-[#E4E4E7]"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-[14px] text-[#09090B] py-1 border-b border-[#E4E4E7]"
                >
                  {link.label}
                </Link>
              )
            )}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="w-full inline-flex items-center justify-between px-3 py-2 border border-[#E4E4E7] bg-[#FAFAFA] rounded-[4px] font-mono text-[12px] text-[#09090B]"
          >
            <span>
              <span className="text-[#52525B] mr-1.5">$</span>
              npx gitspar
            </span>
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#09090B]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#52525B]" />
            )}
          </button>
        </div>
      )}
    </header>
  );
}
