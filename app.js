/* BountyScope — Browser-Native Multi-Agent Runtime
 * Aligned with Open Agentic Web (cognizant-ai-labs/agentic-web) JSON specification.
 * Zero backend required: runs deterministic local rule agents by default,
 * with optional user-supplied LLM API key (Gemini or OpenAI-compatible).
 */

const EMBEDDED_NETWORK_SPEC = {
  "metadata": {
    "name": "bountyscope",
    "description": "Browser-native multi-agent network that evaluates bug bounty program policies for beginners before hunting.",
    "version": "1.0.0",
    "license": "MIT"
  },
  "llm_config": {
    "model_name": "gemini-2.5-flash"
  },
  "max_steps": 12,
  "tools": [
    {
      "name": "bountyscope_orchestrator",
      "function": {
        "description": "Frontman & Coordinator. You coordinate the BountyScope evaluation pipeline.",
        "parameters": {
          "type": "object",
          "required": [
            "policy_text"
          ],
          "properties": {
            "policy_text": {
              "type": "string",
              "description": "Raw bug bounty program policy text pasted by the user."
            }
          }
        }
      },
      "instructions": "You coordinate the BountyScope evaluation pipeline. Given raw bug bounty policy text, delegate sequentially to scope_agent, risk_agent, and plan_agent. Synthesize their structured outputs into a final suitability score (0-100), risk breakdown, and beginner-safe hunting checklist.",
      "tools": [
        "scope_agent",
        "risk_agent",
        "plan_agent"
      ]
    },
    {
      "name": "scope_agent",
      "function": {
        "description": "Scope Extraction Specialist. Parse the bug bounty policy text to identify: (1) explicitly in-scope assets (domains, wildcards, APIs, mobile apps, repos), (2) out-of-scope assets and excluded vulnerability classes, (3) reward hints or program tiers, and (4) ambiguity warnings when scope definitions are vague or missing."
      },
      "instructions": "Parse the bug bounty policy text to identify: (1) explicitly in-scope assets (domains, wildcards, APIs, mobile apps, repos), (2) out-of-scope assets and excluded vulnerability classes, (3) reward hints or program tiers, and (4) ambiguity warnings when scope definitions are vague or missing.",
      "tools": []
    },
    {
      "name": "risk_agent",
      "function": {
        "description": "Policy Risk & Legal Safety Analyst. Evaluate the policy text for beginner hazards: prohibited actions (DoS/DDoS, social engineering, physical attacks, automated scanners, credential stuffing, exfiltration), explicit rate limits (requests per second/minute), KYC/identity/tax requirements for payouts, Safe Harbor protection (explicit, partial, or missing), and data privacy/disclosure restrictions."
      },
      "instructions": "Evaluate the policy text for beginner hazards: prohibited actions (DoS/DDoS, social engineering, physical attacks, automated scanners, credential stuffing, exfiltration), explicit rate limits (requests per second/minute), KYC/identity/tax requirements for payouts, Safe Harbor protection (explicit, partial, or missing), and data privacy/disclosure restrictions. Assign each finding a severity: critical, high, medium, or safe.",
      "tools": []
    },
    {
      "name": "plan_agent",
      "function": {
        "description": "Safe Hunt Checklist Architect. Using findings from scope_agent and risk_agent, construct an actionable, beginner-safe hunting checklist organized into four phases: Before You Start, Safe Recon, Manual Testing, and Reporting & Triage."
      },
      "instructions": "Using findings from scope_agent and risk_agent, construct an actionable, beginner-safe hunting checklist organized into four phases: Before You Start, Safe Recon, Manual Testing, and Reporting & Triage. Tailor every step to enforce detected rate limits, respect prohibited testing methods, prepare required KYC/headers, and stay strictly inside verified in-scope assets.",
      "tools": []
    }
  ]
};

const SAMPLE_POLICIES = {
  novacloud: `NovaCloud Developer Tools — Bug Bounty Policy
Platform: Open Disclosure Program | Rewards: $100 (Low) - $5,000 (Critical)

IN SCOPE:
- *.novacloud.dev
- api.novacloud.dev (v2 REST API)
- app.novacloud.dev
- https://github.com/novacloud/cli

OUT OF SCOPE:
- blog.novacloud.dev and marketing landing pages
- third-party integrations hosted outside novacloud.dev
- Missing SPF/DKIM/DMARC records, self-XSS, and clickjacking without sensitive action

RULES & LIMITS:
- Please limit automated requests to 10 requests per second (10 req/s) and include header X-Bug-Bounty: your-handle.
- Do NOT perform Denial of Service (DoS/DDoS), phishing, social engineering, or spam.
- Create your own free test accounts; do not access or modify other users' data.

PAYOUT & KYC:
- No KYC required to submit or triage reports. Standard W-8BEN/W-9 tax form only required before payout.

SAFE HARBOR:
- Gold Standard Safe Harbor applies. Good-faith security research following this policy is authorized under CFAA and applicable laws, and we will not pursue legal action against you.
- Coordinated disclosure is supported after remediation (90-day standard).`,

  acmepay: `AcmePay FinTech — Private Bug Bounty Program
Rewards: $250 (Low) - $15,000 (Critical)

IN SCOPE:
- app.acmepay.com
- api.acmepay.com/v1/payments
- mobile apps: com.acmepay.ios & com.acmepay.android

OUT OF SCOPE:
- *.staging.acmepay.com
- support.acmepay.com (Zendesk)
- Physical office attacks, employees, and call center social engineering
- Brute force, credential stuffing, and password spraying

RULES & PROHIBITIONS:
- Strictly NO automated vulnerability scanners (Nuclei, Acunetix, Nessus, sqlmap automated mode).
- Rate limit: maximum 2 requests per second (2 req/s). Exceeding this results in automatic IP ban and disqualification.
- Zero tolerance for DoS/DDoS, data exfiltration, or testing live customer cards/accounts.
- You must use your @wearehackerone.com alias when registering test accounts.

KYC & PAYOUT REQUIREMENTS:
- Full KYC identity verification (government-issued ID + selfie) is mandatory BEFORE receiving payouts or accessing private sandbox credentials.

SAFE HARBOR:
- Partial safe harbor: applies only to explicitly listed production assets when all prohibitions and rate limits above are strictly obeyed. Public disclosure is prohibited without written permission.`,

  vaultex: `VaultEx Crypto Exchange — Security Policy
Rewards: Up to $50,000 for critical smart contract drains

SCOPE:
- Main web exchange and associated APIs (exact endpoints may change; check app traffic)
- Smart contracts listed in our docs portal

EXCLUDED:
- DDoS / volumetric flooding attacks
- Phishing or impersonating VaultEx staff
- Social engineering and physical intrusion
- Automated fuzzing against mainnet nodes

TESTING CONDITIONS:
- No explicit rate limit is published; aggressive traffic may trigger permanent account suspension.
- Strictly prohibited to test against real user funds or withdraw stolen tokens.
- Video PoC and full government KYC verification + AML screening required for any bounty payout.
- Disclosure of any finding without written approval forfeits the reward and may result in legal escalation.

LEGAL:
- This policy does not grant explicit safe harbor protection. Researchers operate at their own legal risk.`
};

const STORAGE_KEY = "bountyscope_llm_settings_v1";

const state = {
  networkSpec: EMBEDDED_NETWORK_SPEC,
  settings: loadSettings(),
  lastResult: null,
  lastTrace: [],
  activeRiskFilter: "all",
  checklistState: {}
};

// ---------- Utilities ----------
function $(id) { return document.getElementById(id); }

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { provider: "none", apiKey: "", model: "gemini-2.5-flash", endpoint: "https://api.openai.com/v1/chat/completions" };
}

function saveSettings(s) {
  state.settings = s;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (_) {}
  updateEngineStatusUI();
}

function updateEngineStatusUI() {
  const pill = $("engineStatusPill");
  const text = $("engineStatusText");
  const usingLLM = state.settings.provider !== "none" && state.settings.apiKey.trim().length > 0;
  if (usingLLM) {
    pill.classList.add("llm");
    text.textContent = state.settings.provider === "gemini" ? "BYO Gemini API" : "BYO OpenAI API";
  } else {
    pill.classList.remove("llm");
    text.textContent = "Local Rules Engine";
  }
}

let toastTimer;
function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function uniqueClean(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const clean = item.replace(/^[-*•]\s*/, "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

// ---------- Local Deterministic Agents ----------
function runLocalScopeAgent(policyText) {
  const lines = policyText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const inScope = [];
  const outScope = [];
  const notes = [];
  let section = "general";

  for (const line of lines) {
    const low = line.toLowerCase();
    if (/^(in[\s-]?scope|scope|eligible targets|targets)\s*:?$/i.test(line)) { section = "in"; continue; }
    if (/^(out[\s-]?of[\s-]?scope|excluded|exclusions|not in scope|non-qualifying)\s*:?$/i.test(line)) { section = "out"; continue; }
    if (/^(rules|prohibitions|kyc|payout|safe harbor|legal|testing conditions|disclosure|rewards)\b.*:?$/i.test(low)) { section = "general"; }

    const isBullet = /^[-*•]\s+/.test(line);
    if (section === "in" && isBullet) {
      inScope.push(line);
    } else if (section === "out" && isBullet) {
      outScope.push(line);
    } else if (section === "general") {
      // Catch inline domains/assets if user pasted unstructured text
      const assetMatches = line.match(/(?:\*\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s,;)]*)?/g);
      if (assetMatches && inScope.length < 12 && !/hackerone|bugcrowd|intigriti|example\.com/i.test(line)) {
        for (const m of assetMatches) {
          if (/out of scope|exclude/i.test(low)) outScope.push(m);
          else inScope.push(m);
        }
      }
    }
  }

  // Reward detection
  const rewardMatch = policyText.match(/(?:rewards?|bount(?:y|ies)|payouts?)[^\n]{0,60}(\$[\d,]+(?:\s*[-–to]+\s*\$[\d,]+)?)/i)
    || policyText.match(/(up to\s*\$[\d,]+)/i)
    || policyText.match(/(\$[\d,]+\s*[-–to]+\s*\$[\d,]+)/i);
  const rewardSummary = rewardMatch ? rewardMatch[1].trim() : "Not specified in policy";

  // Clarity scoring
  let clarity = 50;
  if (inScope.length >= 2) clarity += 25;
  else if (inScope.length === 1) clarity += 12;
  if (outScope.length >= 1) clarity += 15;
  if (/may change|exact endpoints|check app traffic|tbd|various|etc\./i.test(policyText)) {
    clarity -= 28;
    notes.push("Scope uses vague wording — confirm target ownership before testing.");
  }
  if (inScope.length === 0) {
    clarity -= 25;
    notes.push("No explicit in-scope domains or endpoints detected.");
  }
  if (rewardMatch) clarity += 10;
  clarity = Math.max(10, Math.min(100, clarity));

  return {
    in_scope: uniqueClean(inScope).slice(0, 14),
    out_of_scope: uniqueClean(outScope).slice(0, 14),
    reward_summary: rewardSummary,
    clarity_score: clarity,
    notes
  };
}

function runLocalRiskAgent(policyText) {
  const low = policyText.toLowerCase();
  const risks = [];
  let safety = 80;

  // 1. Safe Harbor check
  let safeHarborStatus = "missing";
  if (/gold standard safe harbor|good-faith security research.*authorized|will not pursue legal action/i.test(policyText)) {
    safeHarborStatus = "gold";
    safety += 15;
    risks.push({
      category: "Safe Harbor",
      severity: "safe",
      title: "Strong Safe Harbor Protection",
      detail: "Program explicitly authorizes good-faith research and commits not to take legal action when rules are followed.",
      evidence: "Gold standard / authorized research clause"
    });
  } else if (/partial safe harbor|safe harbor.*applies only/i.test(policyText)) {
    safeHarborStatus = "partial";
    safety -= 8;
    risks.push({
      category: "Safe Harbor",
      severity: "medium",
      title: "Partial / Conditional Safe Harbor",
      detail: "Legal protection only applies if you stay strictly on listed assets and obey every restriction.",
      evidence: "Conditional safe harbor clause"
    });
  } else if (/does not grant.*safe harbor|own legal risk|no safe harbor/i.test(policyText) || !/safe harbor/i.test(policyText)) {
    safeHarborStatus = "missing";
    safety -= 28;
    risks.push({
      category: "Safe Harbor",
      severity: "critical",
      title: "No Explicit Safe Harbor Protection",
      detail: "Beginners face elevated legal risk without safe harbor. Avoid aggressive probing or consider another program.",
      evidence: /does not grant.*safe harbor|own legal risk/i.test(policyText) ? "Explicitly excluded" : "Not mentioned in policy"
    });
  }

  // 2. Rate Limit check
  let rateLimit = "Not specified";
  const rlMatch = policyText.match(/(\d+\s*(?:req(?:uests?)?\s*(?:per\s*(?:second|sec|minute|min)|\/\s*(?:s|sec|min))|rps))/i);
  if (rlMatch) {
    rateLimit = rlMatch[1].trim();
    const num = parseInt(rateLimit, 10);
    if (num <= 2) {
      safety -= 10;
      risks.push({
        category: "Rate Limit",
        severity: "high",
        title: `Strict Rate Limit (${rateLimit})`,
        detail: "Exceeding this threshold risks automatic IP bans or disqualification. Throttle tools carefully.",
        evidence: rlMatch[0]
      });
    } else {
      risks.push({
        category: "Rate Limit",
        severity: "safe",
        title: `Clear Rate Limit (${rateLimit})`,
        detail: "Program publishes a predictable request ceiling so you can configure Burp/ffuf safely.",
        evidence: rlMatch[0]
      });
    }
  } else {
    safety -= 8;
    risks.push({
      category: "Rate Limit",
      severity: "medium",
      title: "No Explicit Rate Limit Published",
      detail: "Keep requests conservative (e.g., 1–3 req/s) to avoid triggering WAF bans or unintended disruption.",
      evidence: "No req/s rule found"
    });
  }

  // 3. KYC / Identity check
  let kycRequired = false;
  if (/full kyc|government-issued id|mandatory.*kyc|kyc verification.*required|aml screening/i.test(policyText)) {
    kycRequired = true;
    safety -= 8;
    risks.push({
      category: "KYC & Payout",
      severity: "high",
      title: "Mandatory KYC / Government ID Verification",
      detail: "You must submit government-issued ID (and possibly selfie/AML check) before payout or sandbox access.",
      evidence: "KYC verification required"
    });
  } else if (/no kyc required/i.test(policyText)) {
    risks.push({
      category: "KYC & Payout",
      severity: "safe",
      title: "No KYC Needed to Submit",
      detail: "Beginners can report and get triaged without upfront ID checks; standard tax form applies only on payout.",
      evidence: "No KYC for submission/triage"
    });
  }

  // 4. Automated Scanners Ban
  if (/no automated|strictly no automated|automated.*scanner.*prohibit|automated fuzzing|nuclei.*not allowed|sqlmap/i.test(policyText)) {
    safety -= 10;
    risks.push({
      category: "Prohibition",
      severity: "high",
      title: "Automated Scanners Prohibited",
      detail: "Avoid running Nuclei, sqlmap, Acunetix, or aggressive fuzzers. Stick to manual browser + proxy testing.",
      evidence: "Automated scanner restriction"
    });
  }

  // 5. DoS / DDoS / Social Engineering / Physical
  if (/dos|ddos|denial of service|volumetric flooding/i.test(low)) {
    risks.push({
      category: "Prohibition",
      severity: "critical",
      title: "DoS / DDoS Strictly Forbidden",
      detail: "Never run stress tests, payload bombs, or high-concurrency loops that could degrade availability.",
      evidence: "DoS/DDoS prohibition"
    });
  }
  if (/social engineering|phishing|physical/i.test(low)) {
    risks.push({
      category: "Prohibition",
      severity: "high",
      title: "No Social Engineering or Physical Attacks",
      detail: "Do not email staff, run phishing pages, or target support desks/offices.",
      evidence: "Phishing/social engineering ban"
    });
  }
  if (/brute force|credential stuffing|password spraying/i.test(low)) {
    risks.push({
      category: "Prohibition",
      severity: "medium",
      title: "No Brute Force / Credential Stuffing",
      detail: "Do not run wordlists against login endpoints or reuse leaked credential lists.",
      evidence: "Brute force ban"
    });
  }

  // 6. Data Exfiltration / Live User Data
  if (/data exfiltration|real user funds|live customer|other users' data|modify other users/i.test(low)) {
    risks.push({
      category: "Data Handling",
      severity: "high",
      title: "Zero Tolerance for Live User Data Access",
      detail: "Always test with your own accounts. Stop immediately and report if you accidentally touch another user's data.",
      evidence: "Live customer data rule"
    });
  }

  // 7. Disclosure / NDA
  if (/disclosure.*prohibited without written|forfeits the reward|legal escalation/i.test(low)) {
    safety -= 10;
    risks.push({
      category: "Disclosure",
      severity: "high",
      title: "Strict Non-Disclosure Clause",
      detail: "Never publish writeups, tweets, or PoC videos publicly without written permission from the program.",
      evidence: "Written approval required"
    });
  } else if (/coordinated disclosure/i.test(low)) {
    risks.push({
      category: "Disclosure",
      severity: "safe",
      title: "Coordinated Disclosure Supported",
      detail: "Program supports responsible public writeups after fixes are shipped.",
      evidence: "Coordinated disclosure clause"
    });
  }

  // 8. Special Header / Email Alias
  const headerMatch = policyText.match(/X-[A-Za-z0-9-]+:\s*[^\s,;)]+/i);
  if (headerMatch) {
    risks.push({
      category: "Operational Rule",
      severity: "medium",
      title: `Required Custom Header (${headerMatch[0]})`,
      detail: "Configure your proxy (e.g., Burp Match & Replace) to send this header on every request.",
      evidence: headerMatch[0]
    });
  }
  if (/@wearehackerone\.com/i.test(policyText)) {
    risks.push({
      category: "Operational Rule",
      severity: "medium",
      title: "Platform Email Alias Required",
      detail: "Register test accounts using your @wearehackerone.com alias so triage can verify your traffic.",
      evidence: "@wearehackerone.com"
    });
  }

  safety = Math.max(10, Math.min(100, safety));

  return {
    risks,
    safe_harbor_status: safeHarborStatus,
    kyc_required: kycRequired,
    rate_limit: rateLimit,
    safety_score: safety
  };
}

function runLocalPlanAgent(scopeOut, riskOut, policyText) {
  const headerMatch = policyText.match(/X-[A-Za-z0-9-]+:\s*[^\s,;)]+/i);
  const usesAlias = /@wearehackerone\.com/i.test(policyText);
  const noScanners = riskOut.risks.some(r => /Automated Scanners Prohibited/i.test(r.title));
  const needsVideo = /video poc/i.test(policyText);

  const beforeSteps = [
    riskOut.safe_harbor_status === "missing"
      ? "PAUSE & REVIEW: Safe harbor is missing. Consider choosing a program with explicit legal protection before testing."
      : "Re-read the Safe Harbor section and bookmark the official policy URL for proof of authorization.",
    `Verify your exact target list (${scopeOut.in_scope.length || "0"} in-scope items found) and add out-of-scope hosts to your proxy exclusion rules.`
  ];
  if (riskOut.kyc_required) {
    beforeSteps.push("Confirm you are willing to complete government ID / KYC verification before investing time.");
  }
  if (usesAlias) {
    beforeSteps.push("Create test accounts strictly using your @wearehackerone.com alias.");
  } else {
    beforeSteps.push("Register two isolated free test accounts (User A and User B) for safe access-control testing.");
  }

  const reconSteps = [
    headerMatch
      ? `Configure Burp Suite / Caido Match & Replace to attach header: ${headerMatch[0]}`
      : "Configure an identifying User-Agent or header if recommended by your platform.",
    riskOut.rate_limit !== "Not specified"
      ? `Enforce a hard throttle of ${riskOut.rate_limit} (or slower) across all tools.`
      : "Set a conservative throttle (1–2 req/s) since no explicit rate limit is published.",
    noScanners
      ? "Skip automated vulnerability scanners completely; map endpoints passively by browsing the app."
      : "Start with passive endpoint mapping and light JS bundle inspection before any active checks."
  ];

  const testingSteps = [
    "Test authorization flaws (IDOR/BOLA) strictly between your own User A and User B accounts.",
    "Check business logic, CSRF, and input handling without touching live customer records or payment cards.",
    "Avoid DoS payloads, brute-force wordlists, phishing, and any out-of-scope vulnerability class.",
    "If you accidentally hit real user data, STOP immediately and document only the minimum proof."
  ];

  const reportingSteps = [
    "Write a clear report with exact HTTP request/response, asset name, impact, and minimal PoC.",
    needsVideo
      ? "Record a short, clean Video PoC reproducing the issue from your test account."
      : "Attach clean screenshots showing only your own test accounts (redact sensitive tokens).",
    riskOut.risks.some(r => /Non-Disclosure/i.test(r.title))
      ? "Keep all findings strictly private — do not publish writeups without written approval."
      : "Submit via the official platform channel and wait for triage before discussing publicly."
  ];

  const readiness = Math.round(
    (scopeOut.clarity_score * 0.35) +
    (riskOut.safety_score * 0.45) +
    (riskOut.safe_harbor_status === "gold" ? 20 : riskOut.safe_harbor_status === "partial" ? 10 : 0)
  );

  return {
    phases: [
      { name: "Phase 1 — Before You Start", steps: beforeSteps },
      { name: "Phase 2 — Safe Recon", steps: reconSteps },
      { name: "Phase 3 — Manual Testing", steps: testingSteps },
      { name: "Phase 4 — Reporting & Triage", steps: reportingSteps }
    ],
    readiness_score: Math.max(10, Math.min(100, readiness))
  };
}

// ---------- Optional BYO LLM Execution ----------
async function callUserLLM(policyText, localFallback) {
  const { provider, apiKey, model, endpoint } = state.settings;
  if (provider === "none" || !apiKey.trim()) return null;

  const systemPrompt = `You are the BountyScope 3-agent network (Scope Agent, Risk Agent, Plan Agent).
Return ONLY valid JSON matching this exact shape (no markdown fences):
{
  "headline": "Short program name & evaluation headline",
  "verdict_summary": "1-2 sentence beginner-friendly verdict",
  "scope": { "in_scope": ["..."], "out_of_scope": ["..."], "reward_summary": "...", "clarity_score": 0-100, "notes": [] },
  "risk": {
    "safe_harbor_status": "gold|partial|missing",
    "kyc_required": true|false,
    "rate_limit": "...",
    "safety_score": 0-100,
    "risks": [{ "category": "...", "severity": "critical|high|medium|safe", "title": "...", "detail": "...", "evidence": "..." }]
  },
  "plan": {
    "readiness_score": 0-100,
    "phases": [{ "name": "Phase 1 — ...", "steps": ["..."] }]
  }
}`;

  const userPrompt = `Analyze this bug bounty policy for a beginner hunter:\n\n${policyText}`;

  if (provider === "gemini") {
    const m = (model || "gemini-2.5-flash").trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt + "\n\n" + userPrompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
      })
    });
    if (!resp.ok) throw new Error(`Gemini API HTTP ${resp.status}`);
    const data = await resp.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return JSON.parse(text.replace(/^```json\s*|\s*```$/g, ""));
  } else {
    const url = (endpoint || "https://api.openai.com/v1/chat/completions").trim();
    const m = (model || "gpt-4o-mini").trim();
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: m,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ]
      })
    });
    if (!resp.ok) throw new Error(`LLM API HTTP ${resp.status}`);
    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content || "";
    return JSON.parse(text.replace(/^```json\s*|\s*```$/g, ""));
  }
}

// ---------- Score & Verdict Helper ----------
function computeFinalScore(scope, risk, plan) {
  const overall = Math.round(
    (scope.clarity_score * 0.25) +
    (risk.safety_score * 0.50) +
    (plan.readiness_score * 0.25)
  );
  let grade = "C";
  let verdict = "Proceed with Caution";
  let verdictClass = "warn";
  let summary = "Review the flagged prohibitions and rate limits closely before sending test traffic.";

  if (overall >= 82) {
    grade = overall >= 90 ? "A" : "A-";
    verdict = "Beginner-Friendly";
    verdictClass = "good";
    summary = "Clear scope, strong protections, and manageable rules. A solid choice for beginner hunters.";
  } else if (overall >= 65) {
    grade = "B";
    verdict = "Moderate — Strict Rules";
    verdictClass = "warn";
    summary = "Usable program, but enforce strict throttling and verify KYC/scanner rules before hunting.";
  } else if (overall >= 48) {
    grade = "C";
    verdict = "Experienced Only";
    verdictClass = "warn";
    summary = "Multiple restrictions or ambiguous scope increase mistake risk. Beginners should proceed carefully.";
  } else {
    grade = "D";
    verdict = "High Risk — Skip";
    verdictClass = "risk";
    summary = "Missing safe harbor or severe legal/operational hazards detected. Beginners are advised to pick another target.";
  }

  return { overall, grade, verdict, verdictClass, summary };
}

function guessHeadline(policyText) {
  const firstLine = (policyText.split(/\r?\n/).find(l => l.trim().length > 3) || "Bug Bounty Program").trim();
  return firstLine.length > 58 ? firstLine.slice(0, 58) + "…" : firstLine;
}

// ---------- Pipeline Orchestrator ----------
function setNodeState(id, st, latencyText = null) {
  const node = $(`node-${id}`);
  if (node) node.setAttribute("data-state", st);
  if (latencyText !== null) {
    const lat = $(`lat-${id}`);
    if (lat) lat.textContent = latencyText;
  }
}

async function runAgentNetwork() {
  const policyText = $("policyInput").value.trim();
  if (policyText.length < 20) {
    showToast("Paste a program policy or pick an example first.");
    return;
  }

  const runBtn = $("runAgentsBtn");
  runBtn.disabled = true;
  state.lastTrace = [];
  const logTrace = (agent, msg) => {
    const ts = new Date().toISOString().split("T")[1].slice(0, 12);
    state.lastTrace.push(`[${ts}] [${agent}] ${msg}`);
    $("traceLog").textContent = state.lastTrace.join("\n");
  };

  setNodeState("scope", "idle", "—");
  setNodeState("risk", "idle", "—");
  setNodeState("plan", "idle", "—");
  $("pipelineMeta").textContent = "Running…";

  try {
    let scopeOut, riskOut, planOut, modeUsed = "Local Rules Engine", headline = guessHeadline(policyText), customSummary = null;
    const usingLLM = state.settings.provider !== "none" && state.settings.apiKey.trim().length > 0;

    if (usingLLM) {
      logTrace("orchestrator", `BYO key detected (${state.settings.provider}). Dispatching multi-agent evaluation.`);
      setNodeState("scope", "running", "…");
      setNodeState("risk", "running", "…");
      setNodeState("plan", "running", "…");
      const t0 = performance.now();
      try {
        const llmRes = await callUserLLM(policyText);
        const dt = Math.round(performance.now() - t0);
        if (llmRes?.scope && llmRes?.risk && llmRes?.plan) {
          scopeOut = llmRes.scope;
          riskOut = llmRes.risk;
          planOut = llmRes.plan;
          headline = llmRes.headline || headline;
          customSummary = llmRes.verdict_summary || null;
          modeUsed = state.settings.provider === "gemini" ? "BYO Gemini API" : "BYO OpenAI API";
          setNodeState("scope", "done", `${dt}ms`);
          setNodeState("risk", "done", `${dt}ms`);
          setNodeState("plan", "done", `${dt}ms`);
          logTrace("orchestrator", `LLM synthesis completed in ${dt}ms.`);
        } else {
          throw new Error("Incomplete JSON schema from LLM");
        }
      } catch (err) {
        logTrace("orchestrator", `LLM fallback triggered (${err.message}). Switching to local rules.`);
        showToast("LLM call failed — fell back to Local Rules Engine.");
      }
    }

    if (!scopeOut) {
      // Agent 1: Scope
      setNodeState("scope", "running", "…");
      logTrace("scope_agent", "Scanning policy for in-scope assets, exclusions, and reward hints…");
      const t1 = performance.now();
      await sleep(260);
      scopeOut = runLocalScopeAgent(policyText);
      const d1 = Math.round(performance.now() - t1);
      setNodeState("scope", "done", `${d1}ms`);
      logTrace("scope_agent", `Extracted ${scopeOut.in_scope.length} in-scope, ${scopeOut.out_of_scope.length} excluded (clarity ${scopeOut.clarity_score}%).`);

      // Agent 2: Risk
      setNodeState("risk", "running", "…");
      logTrace("risk_agent", "Checking prohibitions, rate limits, KYC, disclosure rules, and safe harbor…");
      const t2 = performance.now();
      await sleep(280);
      riskOut = runLocalRiskAgent(policyText);
      const d2 = Math.round(performance.now() - t2);
      setNodeState("risk", "done", `${d2}ms`);
      logTrace("risk_agent", `Flagged ${riskOut.risks.length} items. Safe harbor: ${riskOut.safe_harbor_status}. Safety score: ${riskOut.safety_score}%.`);

      // Agent 3: Plan
      setNodeState("plan", "running", "…");
      logTrace("plan_agent", "Synthesizing 4-phase safe hunting checklist from Scope + Risk context…");
      const t3 = performance.now();
      await sleep(240);
      planOut = runLocalPlanAgent(scopeOut, riskOut, policyText);
      const d3 = Math.round(performance.now() - t3);
      setNodeState("plan", "done", `${d3}ms`);
      logTrace("plan_agent", `Built ${planOut.phases.reduce((a, p) => a + p.steps.length, 0)} actionable checklist items.`);
    }

    const scoring = computeFinalScore(scopeOut, riskOut, planOut);
    if (customSummary) scoring.summary = customSummary;

    state.lastResult = { headline, modeUsed, scoring, scope: scopeOut, risk: riskOut, plan: planOut };
    state.checklistState = {};
    state.activeRiskFilter = "all";

    $("pipelineMeta").textContent = "Complete";
    renderResults(state.lastResult);
    logTrace("orchestrator", `Pipeline finished. Suitability Score: ${scoring.overall}/100 (${scoring.verdict}).`);
  } finally {
    runBtn.disabled = false;
  }
}

// ---------- Rendering ----------
function renderResults(res) {
  $("emptyState").classList.add("hidden");
  $("resultsContainer").classList.remove("hidden");

  // Gauge animation
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (res.scoring.overall / 100) * circumference;
  const ring = $("scoreRing");
  ring.style.strokeDashoffset = offset;
  ring.style.stroke = res.scoring.overall >= 80 ? "#10b981" : res.scoring.overall >= 55 ? "#facc15" : "#f43f5e";

  $("scoreNumber").textContent = res.scoring.overall;
  $("scoreGrade").textContent = `Grade ${res.scoring.grade}`;
  const badge = $("verdictBadge");
  badge.textContent = res.scoring.verdict;
  badge.className = `verdict-badge ${res.scoring.verdictClass}`;
  $("resultModeTag").textContent = res.modeUsed;
  $("programHeadline").textContent = res.headline;
  $("verdictSummary").textContent = res.scoring.summary;

  $("barScope").style.width = `${res.scope.clarity_score}%`;
  $("valScope").textContent = `${res.scope.clarity_score}%`;
  $("barSafety").style.width = `${res.risk.safety_score}%`;
  $("valSafety").textContent = `${res.risk.safety_score}%`;
  $("barReady").style.width = `${res.plan.readiness_score}%`;
  $("valReady").textContent = `${res.plan.readiness_score}%`;

  // Quick facts
  const shLabel = { gold: "Gold / Strong", partial: "Partial / Conditional", missing: "Missing (High Risk)" };
  $("factSafeHarbor").textContent = shLabel[res.risk.safe_harbor_status] || res.risk.safe_harbor_status;
  $("factRateLimit").textContent = res.risk.rate_limit || "Not specified";
  $("factKyc").textContent = res.risk.kyc_required ? "Mandatory ID / KYC" : "No upfront KYC";
  $("factRewards").textContent = res.scope.reward_summary || "Not specified";

  // Scope lists
  $("inScopeList").innerHTML = res.scope.in_scope.length
    ? res.scope.in_scope.map(s => `<li>${escapeHtml(s)}</li>`).join("")
    : `<li>No explicit in-scope assets detected.</li>`;

  $("outScopeList").innerHTML = res.scope.out_of_scope.length
    ? res.scope.out_of_scope.map(s => `<li>${escapeHtml(s)}</li>`).join("")
    : `<li>No explicit exclusions detected.</li>`;

  // Risk filter buttons reset
  document.querySelectorAll("#riskFilterBar .filter-chip").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === "all");
  });
  renderRisks();

  // Checklist
  renderChecklist(res.plan.phases);
}

function renderRisks() {
  if (!state.lastResult) return;
  const filter = state.activeRiskFilter;
  const items = state.lastResult.risk.risks.filter(r => filter === "all" || r.severity === filter);
  const container = $("riskList");
  if (!items.length) {
    container.innerHTML = `<p class="panel-sub">No findings in this severity filter.</p>`;
    return;
  }
  container.innerHTML = items.map(r => `
    <div class="risk-item ${escapeHtml(r.severity)}">
      <span class="risk-pill ${escapeHtml(r.severity)}">${escapeHtml(r.severity)}</span>
      <div class="risk-body">
        <h4>${escapeHtml(r.title)}</h4>
        <p>${escapeHtml(r.detail)}</p>
        ${r.evidence ? `<span class="risk-evidence">${escapeHtml(r.category)}: ${escapeHtml(r.evidence)}</span>` : ""}
      </div>
    </div>
  `).join("");
}

function renderChecklist(phases) {
  const container = $("checklistPhases");
  let idx = 0;
  container.innerHTML = phases.map(phase => {
    const itemsHtml = phase.steps.map(step => {
      const id = `chk-${idx++}`;
      const checked = !!state.checklistState[id];
      return `
        <label class="check-item ${checked ? "checked" : ""}">
          <input type="checkbox" data-chk="${id}" ${checked ? "checked" : ""} />
          <span>${escapeHtml(step)}</span>
        </label>
      `;
    }).join("");
    return `<div class="phase-block"><h4>${escapeHtml(phase.name)}</h4>${itemsHtml}</div>`;
  }).join("");

  container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.addEventListener("change", (e) => {
      const id = e.target.dataset.chk;
      state.checklistState[id] = e.target.checked;
      e.target.closest(".check-item").classList.toggle("checked", e.target.checked);
      updateChecklistProgress();
    });
  });
  updateChecklistProgress();
}

function updateChecklistProgress() {
  const boxes = document.querySelectorAll('#checklistPhases input[type="checkbox"]');
  const total = boxes.length;
  const done = Array.from(boxes).filter(b => b.checked).length;
  $("checkProgress").textContent = `${done} / ${total} done`;
  $("checklistProgressFill").style.width = total ? `${Math.round((done / total) * 100)}%` : "0%";
}

// ---------- Copy / Export Formatters ----------
function buildMarkdown(section = "full") {
  if (!state.lastResult) return "";
  const r = state.lastResult;

  const scopeMd = [
    `## Scope Summary`,
    `- **Rewards:** ${r.scope.reward_summary}`,
    `- **In-Scope (${r.scope.in_scope.length}):**`,
    ...r.scope.in_scope.map(s => `  - ${s}`),
    `- **Out-of-Scope (${r.scope.out_of_scope.length}):**`,
    ...r.scope.out_of_scope.map(s => `  - ${s}`)
  ].join("\n");

  const risksMd = [
    `## Risk Assessment`,
    `- **Safe Harbor:** ${r.risk.safe_harbor_status}`,
    `- **Rate Limit:** ${r.risk.rate_limit}`,
    `- **KYC Required:** ${r.risk.kyc_required ? "Yes" : "No"}`,
    ``,
    ...r.risk.risks.map(x => `- **[${x.severity.toUpperCase()}] ${x.title}:** ${x.detail}`)
  ].join("\n");

  const planMd = [
    `## Safe Hunt Checklist`,
    ...r.plan.phases.flatMap(p => [`\n### ${p.name}`, ...p.steps.map(s => `- [ ] ${s}`)])
  ].join("\n");

  if (section === "scope") return scopeMd;
  if (section === "risks") return risksMd;
  if (section === "plan") return planMd;

  return [
    `# BountyScope Report — ${r.headline}`,
    `**Suitability Score:** ${r.scoring.overall}/100 (Grade ${r.scoring.grade} — ${r.scoring.verdict})`,
    `**Engine:** ${r.modeUsed}`,
    `> ${r.scoring.summary}`,
    ``,
    scopeMd,
    ``,
    risksMd,
    ``,
    planMd,
    ``,
    `_Generated locally by BountyScope (Open Agentic Web browser runtime)._`
  ].join("\n");
}

// ---------- Event Wiring ----------
async function init() {
  // Try loading live JSON file when hosted; fall back cleanly on file://
  try {
    const resp = await fetch("agents/bountyscope-network.json");
    if (resp.ok) state.networkSpec = await resp.json();
  } catch (_) {}

  updateEngineStatusUI();

  // Sample buttons
  document.querySelectorAll("[data-sample]").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sample;
      $("policyInput").value = SAMPLE_POLICIES[key] || "";
      $("charCount").textContent = `${$("policyInput").value.length} chars`;
      showToast(`Loaded ${btn.textContent} example.`);
    });
  });

  // Char counter
  $("policyInput").addEventListener("input", () => {
    $("charCount").textContent = `${$("policyInput").value.length} chars`;
  });

  $("runAgentsBtn").addEventListener("click", runAgentNetwork);
  $("clearInputBtn").addEventListener("click", () => {
    $("policyInput").value = "";
    $("charCount").textContent = "0 chars";
  });

  // Risk filters
  document.querySelectorAll("#riskFilterBar .filter-chip").forEach(btn => {
    btn.addEventListener("click", () => {
      state.activeRiskFilter = btn.dataset.filter;
      document.querySelectorAll("#riskFilterBar .filter-chip").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderRisks();
    });
  });

  // Copy buttons
  document.querySelectorAll("[data-copy]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const md = buildMarkdown(btn.dataset.copy);
      if (!md) return showToast("Run an evaluation first.");
      await navigator.clipboard.writeText(md);
      showToast(`Copied ${btn.dataset.copy} report to clipboard!`);
    });
  });

  $("downloadMdBtn").addEventListener("click", () => {
    if (!state.lastResult) return;
    downloadFile("bountyscope-report.md", buildMarkdown("full"), "text/markdown;charset=utf-8");
    showToast("Downloaded bountyscope-report.md");
  });

  $("downloadTraceBtn").addEventListener("click", () => {
    if (!state.lastResult) return;
    downloadFile("bountyscope-trace.json", JSON.stringify({ trace: state.lastTrace, result: state.lastResult }, null, 2), "application/json");
    showToast("Exported bountyscope-trace.json");
  });

  // Settings Modal
  const syncProviderUI = () => {
    const p = $("llmProvider").value;
    $("llmKeyFields").classList.toggle("hidden", p === "none");
    $("customEndpointWrap").classList.toggle("hidden", p !== "openai");
    if (p === "gemini" && !$("llmModel").value) $("llmModel").value = "gemini-2.5-flash";
    if (p === "openai" && (!$("llmModel").value || $("llmModel").value.startsWith("gemini"))) $("llmModel").value = "gpt-4o-mini";
  };

  $("openSettingsBtn").addEventListener("click", () => {
    $("llmProvider").value = state.settings.provider;
    $("llmApiKey").value = state.settings.apiKey;
    $("llmModel").value = state.settings.model;
    $("llmEndpoint").value = state.settings.endpoint;
    syncProviderUI();
    $("settingsModal").classList.remove("hidden");
  });
  $("llmProvider").addEventListener("change", syncProviderUI);

  $("saveSettingsBtn").addEventListener("click", () => {
    saveSettings({
      provider: $("llmProvider").value,
      apiKey: $("llmApiKey").value.trim(),
      model: $("llmModel").value.trim() || ($("llmProvider").value === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini"),
      endpoint: $("llmEndpoint").value.trim() || "https://api.openai.com/v1/chat/completions"
    });
    $("settingsModal").classList.add("hidden");
    showToast("Settings saved locally in browser.");
  });

  $("clearKeyBtn").addEventListener("click", () => {
    saveSettings({ provider: "none", apiKey: "", model: "gemini-2.5-flash", endpoint: "https://api.openai.com/v1/chat/completions" });
    $("llmProvider").value = "none";
    $("llmApiKey").value = "";
    syncProviderUI();
    showToast("API key cleared. Using Local Rules Engine.");
  });

  // Network Spec Modal
  $("openSpecBtn").addEventListener("click", () => {
    $("specJsonView").textContent = JSON.stringify(state.networkSpec, null, 2);
    $("specModal").classList.remove("hidden");
  });
  $("copySpecBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText(JSON.stringify(state.networkSpec, null, 2));
    showToast("Copied bountyscope-network.json!");
  });
  $("downloadSpecBtn").addEventListener("click", () => {
    downloadFile("bountyscope-network.json", JSON.stringify(state.networkSpec, null, 2), "application/json");
  });

  // Modal close handlers
  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => $(btn.dataset.close).classList.add("hidden"));
  });
  document.querySelectorAll(".modal-backdrop").forEach(bd => {
    bd.addEventListener("click", (e) => {
      if (e.target === bd) bd.classList.add("hidden");
    });
  });

  // Preload beginner-friendly example for instant judge experience
  $("policyInput").value = SAMPLE_POLICIES.novacloud;
  $("charCount").textContent = `${$("policyInput").value.length} chars`;
}

document.addEventListener("DOMContentLoaded", init);
