---
name: anti-slop-devtools-ui
description: >-
  Strict Anti-AI-Slop visual, layout, and copywriting standard for building
  developer-tool websites and interactive engineering UIs. Apply automatically
  when designing, refactoring, or auditing frontend pages, landing pages,
  dashboards, or interactive demos for developer tools.
---

# Anti-AI-Slop Developer-Tool UI Standard

Never build anything that looks like a generic AI-generated SaaS template.
Follow editorial light-mode developer-tool craft modeled on high-trust tools
like Greptile, Graphite, Qodo, CodeRabbit, and Linear.

## 1. Banned Colors and Effects

- No purple, indigo, or cyan gradients.
- No glowing neon orbs or ambient radial gradient blobs.
- No glassmorphism blobs or frosted-blur hero cards.
- No rainbow or animated gradient borders.
- No generic dark-mode neon SaaS templates.
- No drop-shadow glow cards.

## 2. Banned Layout Cliches

- No centered generic hero stacked over 3 identical icon-in-circle feature cards.
- No fake "Trusted by" logo strips.
- No fake testimonials or fabricated user avatars.
- No generic 3-tier SaaS pricing table.
- No decorative stock illustrations or abstract AI art.

## 3. Banned Copy

- Zero hype buzzwords: "Revolutionize", "Unleash", "Supercharge", "Next-Gen",
  "Seamless", "Empower", "Game-changing", "Elevating".
- Zero AI syntax cliches ("Not just X, it's Y").
- Zero em-dashes. Use periods, colons, parentheses, or commas instead.
- Zero emojis as bullet icons or UI chrome.
- Zero fabricated stats, fake percentages, or unverified claims.
- Zero raw markdown syntax (`**`, `` ` ``) leaking into rendered UI text;
  always render real HTML elements (`<code>`, `<strong>`).

## 4. Required Visual Direction

### Surface, Ink, and Borders (Light-Mode Editorial Canvas)
- Canvas background: `#FAFAFA`
- Elevated surface: `#FFFFFF`
- Primary ink: `#0A0A0A`
- Secondary / muted ink: `#52525B`
- Hairline borders: `1px solid #E4E4E7` (prefer hairlines over drop shadows)

### Code and Terminal Panels ONLY
- Deep obsidian code frame: `#09090B`
- Reserved strictly for real code diffs, CLI output (for example `npx <tool>`),
  generated test files, and formal verification contracts.
- Never turn the whole page into a dark-mode neon backdrop.

### Semantic Accent Pair ONLY
- Verified pass / confirmed intent: `#059669`
- Caught silent bug / failed check: `#DC2626`
- Keep accents restrained to status badges, diff gutters, pass/fail indicators,
  and inline verification signals.

### Typography
- Display and UI: Geometric grotesk (`Geist` or `Plus Jakarta Sans`) with tight
  display tracking (`-0.03em`).
- Code, step markers (`[01]`, `[02]`, `[03]`), diffs, and benchmark metrics:
  `JetBrains Mono` or `Geist Mono` with `tabular-nums`.

## 5. Structural Principles

- Lead with an asymmetric 2-column hero: concise 6 to 8 word headline, one plain
  human sentence, copyable CLI command pill, primary and secondary actions on
  the left; an interactive real product window on the right.
- Present workflows as numbered editorial steps (`[01]`, `[02]`, `[03]`) with
  hairline dividers and concrete code artifacts.
- Report benchmarks honestly with exact baselines, sample sizes, and plain
  tabular alignment. Label unsigned hashes accurately (never overclaim
  cryptographic guarantees).
- Ensure desktop (`1440x900`) and mobile (`390x844`) layouts have zero overlap,
  zero horizontal overflow, zero console errors, and crisp visual hierarchy.
