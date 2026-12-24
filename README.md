<!-- yowanda-polish:start -->
<div align="center">

# 🛡️ BountyScope

### Browser-native multi-agent tool that scores bug bounty program suitability and flags policy hazards before testing.

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=17&duration=2800&pause=900&color=2F81F7&center=true&vCenter=true&width=720&lines=Browser-native+multi-agent+tool+that+scores+bug+bounty+program%E2%80%A6;Security+Tooling+%C2%B7+JavaScript;Built+by+%40yowanda" alt="Project typing banner" />

<br/>

![Stack: JavaScript](https://img.shields.io/badge/Stack-JavaScript-2f81f7?style=for-the-badge&logo=javascript&logoColor=white) ![Type: Security Tooling](https://img.shields.io/badge/Type-Security%20Tooling-24292f?style=for-the-badge) [![Stars](https://img.shields.io/github/stars/yowanda/bountyscope?style=for-the-badge&color=2f81f7)](https://github.com/yowanda/bountyscope/stargazers) [![Last commit](https://img.shields.io/github/last-commit/yowanda/bountyscope?style=for-the-badge&color=2f81f7)](https://github.com/yowanda/bountyscope/commits) [![Live demo](https://img.shields.io/badge/Live-Demo-2f81f7?style=for-the-badge&logo=githubpages&logoColor=white)](https://yowanda.github.io/bountyscope/)

</div>

---

## ✨ At a glance

| | |
|---|---|
| **Project** | `bountyscope` |
| **Category** | 🛡️ Security Tooling |
| **Primary stack** | JavaScript |
| **Visibility** | Public |
| **Link** | [Open link](https://yowanda.github.io/bountyscope/) |

<details>
<summary><b>About this repository</b></summary>

Part of [@yowanda](https://github.com/yowanda)'s security tooling portfolio. The original project documentation is preserved below.

</details>

---

<!-- yowanda-polish:end -->
**A browser-native multi-agent network that helps beginner bug bounty hunters evaluate program policies before sending a single request.**

Built for the **Open Agentic Web Challenge** (Devpost, deadline January 11, 2027).

- **100% Client-Side / Zero Backend** — runs entirely in the browser and deploys anywhere as static files.
- **Open Agentic Web Spec** — declarative 3-agent network defined in `agents/bountyscope-network.json` (`cognizant-ai-labs/agentic-web` style).
- **Zero-Key Default** — works offline out of the box using a deterministic local rule engine, with an optional BYO LLM key (Gemini or OpenAI-compatible).
- **Beginner Safety First** — calculates a 0–100 Suitability Score, flags legal/operational hazards with color-coded severities, and produces an interactive pre-hunt checklist.

---

## Quick Start

### Option 1: Open directly
You can open `index.html` directly in any modern browser (the network JSON is also embedded as a fallback for `file://`).

### Option 2: Run with a local static server (Recommended)
```bash
# Using Python
python3 -m http.server 8080

# Or using Node.js
npx serve .
```
Then visit `http://localhost:8080`.

### Static Deployment
Push this repository to **GitHub Pages**, **Vercel**, or **Netlify** with **no build step required** (output directory: `.`).

---

## Agent Network Architecture

Defined in [`agents/bountyscope-network.json`](agents/bountyscope-network.json):

```text
                    +------------------------------+
                    |   bountyscope_orchestrator   |
                    |     (Frontman / Synthesis)   |
                    +--------------+---------------+
                                   |
                 +-----------------+-----------------+
                 v                                   v
      +---------------------+             +---------------------+
      |     scope_agent     |             |     risk_agent      |
      |  Assets, Exclusions |             | Bans, Rate Limits,  |
      |   & Clarity Score   |             | KYC & Safe Harbor   |
      +----------+----------+             +----------+----------+
                 |                                   |
                 +-----------------+-----------------+
                                   v
                        +---------------------+
                        |     plan_agent      |
                        | 4-Phase Safe Hunt   |
                        |      Checklist      |
                        +---------------------+
```

| Agent | Role | Output |
| :--- | :--- | :--- |
| **`bountyscope_orchestrator`** | Coordinates pipeline execution & synthesizes the final Suitability Score (0–100). | Score, Grade, Verdict, Report Export |
| **`scope_agent`** | Parses in-scope targets, out-of-scope exclusions, reward hints, and ambiguity warnings. | `in_scope[]`, `out_of_scope[]`, `clarity_score` |
| **`risk_agent`** | Flags DoS/scanner/social-engineering bans, rate limits, KYC requirements, disclosure rules, and Safe Harbor protection. | Color-coded `risks[]` (`critical`/`high`/`medium`/`safe`), `safety_score` |
| **`plan_agent`** | Combines Scope + Risk context into a 4-phase interactive checklist (`Before You Start`, `Safe Recon`, `Manual Testing`, `Reporting & Triage`). | `phases[]`, `readiness_score` |

---

## Optional BYO LLM API Key

By default, BountyScope runs its **Local Rules Engine** with zero external network calls.  
Click **LLM Key** in the top bar to optionally configure your own **Google Gemini** or **OpenAI-compatible** key:
- Stored locally in your browser's `localStorage` only.
- Sent directly from your browser to the chosen provider endpoint.
- Automatically falls back to the Local Rules Engine if the API call fails or rate-limits.

---

## Demo Video Script (Under 2 Minutes)

**Target Length:** ~1 minute 45 seconds  
**Format:** Screen recording with voiceover (1080p, dark browser theme)

| Time | Screen Action | Narration |
| :--- | :--- | :--- |
| **0:00 – 0:15** | Show the BountyScope landing screen with the 3-agent pipeline. | "Beginners often jump into bug bounty programs without realizing they lack safe harbor, ban automated scanners, or enforce strict rate limits. This is **BountyScope**—a browser-native agent network built for the Open Agentic Web Challenge." |
| **0:15 – 0:30** | Click **NovaCloud (Beginner-Friendly)** example & click **Run Agent Network**. | "It runs 100% in the browser with zero backend. Watch our three specialized agents—Scope, Risk, and Plan—execute sequentially right inside the page, even without an API key." |
| **0:30 – 0:55** | Scroll through Suitability Score (Grade A), Scope Boundaries, Green/Safe Risk badges, and Interactive Checklist. | "For NovaCloud, BountyScope gives a high beginner suitability score: gold-standard safe harbor, a clear 10 req/s rate limit, no upfront KYC, and a tailored 4-phase safe hunt checklist." |
| **0:55 – 1:18** | Click **VaultEx (High Risk)** example & run again. Filter risks by **Critical**. | "Now let's test a high-risk policy. Immediately the Risk Agent flags missing safe harbor as Critical, mandatory KYC/AML verification, and strict non-disclosure—warning beginners to skip." |
| **1:18 – 1:35** | Click **Copy Full Report**, open **Network JSON** modal, then briefly show **LLM Key** modal. | "Every output is one-click copyable as Markdown. Judges can inspect the declarative `bountyscope-network.json` spec right here, and users can optionally bring their own Gemini or OpenAI key for deeper semantic analysis." |
| **1:35 – 1:45** | Close on the dashboard with a quick check-off of two checklist items. | "BountyScope helps new hunters stay legal, in-scope, and safe—powered entirely by the Open Agentic Web." |

---

## Disclaimer
BountyScope is an educational planning assistant, not legal advice. Always read and comply with the official bug bounty program terms before performing any security testing.

## License
MIT License — see [`LICENSE`](LICENSE).

---

<div align="center">

Built and maintained by [@yowanda](https://github.com/yowanda) · [Back to top](#readme)

<img src="https://capsule-render.vercel.app/api?type=waving&color=2f81f7&height=70&section=footer" alt="" />

</div>
