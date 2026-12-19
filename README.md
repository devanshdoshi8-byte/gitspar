# GitSpar 🛡️ — Verified Change Understanding for AI-Assisted Code

> *"An editor-agnostic diagnostic gatekeeper that turns AI-generated code changes into executable comprehension drills."*

[![npm version](https://img.shields.io/badge/npm-v0.3.0-blue.svg)](https://www.npmjs.com/package/gitspar)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![tests](https://img.shields.io/badge/vitest-passing-brightgreen.svg)](test/gitspar.test.ts)
[![node](https://img.shields.io/badge/node-%3E%3D20-orange.svg)](package.json)

---

### 🌐 Live Web Portal & Interactive Simulator
- **Live Production App:** [https://gitspar.vercel.app](https://gitspar.vercel.app)
- **Live Interactive Mutation Simulator:** [https://gitspar.vercel.app/demo](https://gitspar.vercel.app/demo)
- **Reviewer & Team Leaderboard:** [https://gitspar.vercel.app/dashboard](https://gitspar.vercel.app/dashboard)
- **Clean-Room Verification Portal:** [https://gitspar.vercel.app/verify/PR-1082](https://gitspar.vercel.app/verify/PR-1082)
- **Automated Engine Benchmarks:** [BENCHMARKS.md](BENCHMARKS.md) (100% mutant kill rate & CI enforcement).
- **Vercel Deployment Guide:** [DEPLOYMENT.md](DEPLOYMENT.md).

---

## 🌪️ The Problem

In the modern AI coding landscape (Antigravity, Cursor, Claude Code, GitHub Copilot, Codex, Windsurf), developers and students generate hundreds of lines of code in seconds ("vibe coding"). While raw speed has skyrocketed, it has opened two critical vulnerabilities:

1. **Cognitive Debt:** Authors commit large AI-crafted pull requests without deeply understanding boundary conditions, edge cases, or failure modes.
2. **The Reviewer Trust Gap:** Hackathon judges, university CS instructors, engineering leads, and open-source maintainers are inundated with AI submissions where the human author cannot explain, diagnose, or debug the code under review.

**GitSpar solves this without multiple-choice quizzes or synthetic toy puzzles.** It uses the developer's **own working-tree Git diff** to generate a fast, executable, and cryptographically verifiable **Change Understanding Assessment**.

---

## ⚡ How It Works: The 4-Step Loop

GitSpar is grounded in automated software testing principles and mutation analysis:

```mermaid
flowchart TD
    A["1. Git Working-Tree Discovery"] --> B["2. Blind Independent Oracle"]
    B --> C{"Baseline Run (Unmodified)"}
    C -->|"FAILS (RED)"| D["Mode B: Real Defect Discovery"]
    C -->|"PASSES (GREEN)"| E["Mode A: AST Boundary Mutation Drill"]
    D --> F["Developer Fixes Working Tree"]
    E --> G["Developer Diagnoses Injected Mutant"]
    F --> H["3. Final Repair Verification (GREEN)"]
    G --> H
    H --> I["4. Cryptographic Proof & PR Receipt"]
```

### 1. Cryptographic Git Working-Tree Fingerprinting
GitSpar scans tracked modifications (`git diff HEAD`) and untracked files, computing a SHA-256 fingerprint (`working_diff_sha256`) concatenated with `base_commit_sha`. The assessment is bound to the exact patch being reviewed.

### 2. Blind Independent Oracle (Solving the Oracle Problem)
Automated tools that inspect implementation code to generate assertions merely test a bug against itself. GitSpar shows the developer **only** the exported function signature (`name(params: types): returnType`) with the body completely hidden. The developer must independently state the boundary inputs (e.g. `100, false`) and expected output (`90`).

### 3. Dual-Mode Verification Engine
- **Mode B (`real_defect`):** If the unmodified code fails the developer's independent expectation, GitSpar routes to real defect diagnosis. The developer fixes their working tree until Vitest turns green.
- **Mode A (`mutation_drill`):** If the unmodified code passes, `ts-morph` injects a single deterministic AST boundary mutant (`>=` $\leftrightarrow$ `>`, `<=` $\leftrightarrow$ `<`, `===` $\leftrightarrow$ `!==`) into a temporary file. The developer must identify the mutated line, state the correct condition, and explain the root cause.

### 4. Verifiable Receipts
GitSpar generates `.gitspar/receipt.json` and `.gitspar/PR_RECEIPT.md` containing full diagnostic proof ready for GitHub Pull Requests.

---

## 🥊 Why Not Chat Quizzes?

Existing tools either rely on pre-made interview puzzles (PraxisAI, Codritium) or paste code into an LLM to generate multiple-choice chat questions (PR Guard, Own Your Diff). Here is why GitSpar is different:

| Capability | Copy-Paste Chat Quizzes (PR Guard, Own Your Diff) | GitSpar 🛡️ |
| :--- | :--- | :--- |
| **Assessment Target** | Generic LLM-generated trivia questions | Developer's exact Git working diff |
| **Execution Grounding** | None (pure text / chat interface) | **Isolated local Vitest test harness** |
| **Oracle Independence** | Biased by implementation body | **Strict blind signature oracle** |
| **Fault Injection** | Hallucinated hypothetical edge cases | **Deterministic AST boundary mutation (`ts-morph`)** |
| **Tamper Resistance** | Easy to feed directly back to another AI chat | Bound to local cryptographic diff SHA-256 |
| **CI / PR Automation** | Manual copy-pasting into PR | **Automated non-interactive CI check (`--ci`)** |
| **Tool Conflicts** | Often requires heavy external dependencies | **Zero-conflict native ESM (no `inquirer`/`chalk` collisions)** |

---

## 🚀 Quick Start (Local Setup)

### 1. Run via `npx`
Run directly in any Git repository containing TypeScript changes:
```bash
npx gitspar
```

Or target a specific module:
```bash
npx gitspar examples/checkoutDiscount.ts
```

### 2. Interactive Workflow
1. **Approve execution:** Approve running the selected pure function in the local test harness (`y`).
2. **Specify Blind Oracle:** Enter boundary input arguments (e.g. `100, false`) and expected return value (`90`).
3. **Diagnose & Repair:** Identify the mutated line number and write a concise 1-sentence diagnostic explanation.
4. **View Verified Receipt:**
   ```bash
   npm run receipt
   ```

---

## 🤖 GitHub Action Setup (CI Gatekeeper)

Add GitSpar as a gatekeeper to your repository so pull requests cannot be merged without verified proof of human understanding.

Create `.github/workflows/gitspar-gate.yml`:

```yaml
name: GitSpar Verification Gatekeeper

on:
  pull_request:
    branches: [ main, master ]

permissions:
  contents: read
  pull-requests: write

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npx gitspar --ci
      - uses: actions/github-script@v7
        if: always()
        with:
          script: |
            const fs = require('fs');
            if (fs.existsSync('.gitspar/PR_RECEIPT.md')) {
              const body = fs.readFileSync('.gitspar/PR_RECEIPT.md', 'utf8');
              github.rest.issues.createComment({
                owner: context.repo.owner,
                repo: context.repo.repo,
                issue_number: context.issue.number,
                body: `<!-- gitspar -->\n${body}`
              });
            }
```

If code is pushed without a valid receipt corresponding to the diff, the action fails with an actionable reminder:
```text
❌ GitSpar Check Failed: Working tree has unverified changes. Run `npx gitspar` locally to verify your changes before pushing.
```

---

## 📊 Reproducible Benchmark (100 Functions)

GitSpar includes a deterministic, offline 100-function benchmark harness (`benchmarks/dataset-100.ts` + `scripts/eval-harness.ts`) split across 4 domains: 25 Fintech/Billing, 25 Auth/Permissions, 25 State/Async Concurrency, and 25 Clean Low-Risk UI/Formatting controls (60 defective, 40 defect-free controls).

Reproduce locally (no API keys required):

```bash
npx tsx scripts/eval-harness.ts
```

Committed outputs: [`benchmarks/results/eval-100.json`](benchmarks/results/eval-100.json) and [`benchmarks/results/eval-100.csv`](benchmarks/results/eval-100.csv).

**Measured Results (`riskScore >= 40`, Node `v24.19.0`, `win32`):**

| Metric | GitSpar (`AST >= 40`) | Naive Baseline (Simulated)* |
| :--- | :--- | :--- |
| **True Positives (TP)** | 52 | 5 |
| **False Positives (FP)** | 7 | 0 |
| **True Negatives (TN)** | 33 | 40 |
| **False Negatives (FN)** | 8 | 55 |
| **Precision** | 88.14% | 100.00% |
| **Recall** | 86.67% | 8.33% |
| **F1 Score** | 87.39% | 15.38% |
| **False Positive Rate (FPR)** | 17.50% | 0.00% |
| **Accuracy** | 85.00% | 45.00% |

- **Median Latency per Function:** `2.66 ms` AST Risk Scorer, `621.98 ms` JiT-Oracle probe execution (`625.01 ms` total across 100/100 functions and 300 executed probes).
- **McNemar's Test (vs. simulated baseline):** discordant pairs `b = 49` (GitSpar only correct) vs `c = 9` (baseline only correct), continuity-corrected χ² = `26.224`, asymptotic `p = 3.0400e-7`, exact two-sided binomial `p = 8.9594e-8`.
- **Direct JiT-Oracle Probe Anomaly Signals:** `11/60` defective functions threw runtime errors and `4/60` exhibited IEEE-754 float drift (`15/60` total direct anomaly signals prior to human-oracle inspection).
- **Observed Weak Spots:** Recall is `100.0%` on off-by-one boundaries (`24/24`) and missing role guards (`7/7`), but `37.5%` on `unhandled_promise_race` (`3/8`), since static operator/keyword heuristics miss concurrency races without boundary expressions. Overall FPR is `17.50%` (`7/40`), driven by clean controls using `>`, `<=`, or `===`.

*\*Baseline note: the naive LLM self-review baseline is a deterministic offline heuristic simulation modeling single-pass "LGTM" review complacency—not a live paid LLM API run.*

---

## ⚙️ Configuration (`.gitspar/config.json`)

Customize GitSpar behavior via an optional `.gitspar/config.json`:

```json
{
  "baseBranch": "origin/main",
  "minExplanationLength": 15,
  "requiredMode": "mutation_drill"
}
```

---

## 🛡️ License

MIT © 2026 GitSpar Contributors.
