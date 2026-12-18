"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CliCopyPillProps {
  command?: string;
}

export function CliCopyPill({ command = "npx gitspar" }: CliCopyPillProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(command).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${command} command`}
      className="inline-flex items-center gap-3 px-3.5 py-2 border border-[#E4E4E7] bg-[#FFFFFF] hover:border-[#A1A1AA] rounded-[4px] font-mono text-[12.5px] text-[#0A0A0A] transition-colors"
    >
      <span className="text-[#52525B] select-none">$</span>
      <span>{command}</span>
      {copied ? (
        <Check className="w-3.5 h-3.5 text-[#059669]" />
      ) : (
        <Copy className="w-3.5 h-3.5 text-[#52525B]" />
      )}
    </button>
  );
}
