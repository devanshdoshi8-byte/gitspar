"use client";

import React from "react";

interface InlineCodeTextProps {
  text: string;
  codeClassName?: string;
}

/**
 * Splits a plain string containing backtick-wrapped spans and renders
 * styled <code> elements instead of literal backtick characters.
 */
export function InlineCodeText({ text, codeClassName }: InlineCodeTextProps) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
          const content = part.slice(1, -1);
          return (
            <code
              key={idx}
              className={
                codeClassName ||
                "font-mono text-[0.875em] px-1.5 py-0.5 bg-[#F4F4F5] text-[#0A0A0A] border border-[#E4E4E7] rounded-[3px]"
              }
            >
              {content}
            </code>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
