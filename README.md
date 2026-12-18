# PROOFMATRIX AI

**Evidence. Intelligence. Decisions.**

PROOFMATRIX AI is an AI-assisted evidence-reasoning, policy-intelligence, and adversarial document analysis platform built for the **KLYMB.AI Context War** challenge.

The deterministic reasoning engine is the **sole authority** for eligibility verdicts and minimal evidence sets. An optional server-side **Google Gemini** intelligence layer provides advisory document summaries, fact classifications, policy observations, contradiction notes, and prompt-injection/risk indicators grounded in the verified deterministic decision.

The entire application—React frontend and all `/api/*` backend routes—is architected to deploy through **one single Cloudflare Pages project** using Cloudflare Pages Functions and a shared runtime-agnostic TypeScript engine. No separate Worker deployment, Firebase, Supabase, or external database is required.

---

## Architecture Overview

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (dark navy default with light theme toggle), custom brand emblem/favicon, collapsible 9-section sidebar, interactive Evidence Relationship Graph, and responsive SVG charts.
- **Backend (Production)**: Single Cloudflare Pages project with Pages Functions (`functions/api/[[path]].ts`) delegating to the shared runtime-agnostic Web Fetch API router (`shared/router.ts`). Cloudflare bindings (`context.env`) are forwarded directly into the router.
- **Backend (Local Dev)**: Express adapter (`server.ts`, with `dotenv/config`) wrapping the exact same `handleApiRequest` function on port 3000 with Vite middleware.
- **Deterministic Decision Engine (`shared/engine.ts`)**: 100% deterministic, reproducible TypeScript rule extraction, authority precedence ranking, temporal validity filtering, conflict detection, and exact combinatorial evidence minimization. Zero LLMs participate in eligibility verdicts.
- **Advisory AI Layer (`shared/ai.ts`)**: Server-side `@google/genai` Interactions API integration (`ai.interactions.create`, default model `gemini-4-hydrogen`, `store: false`, strict JSON schema `response_format`, `<untrusted_document>` XML isolation, document-ID grounding sanitizer, and 25s request timeout returning `504 AI_TIMEOUT`). Fails gracefully with `503 AI_NOT_CONFIGURED` when `GEMINI_API_KEY` is absent while still returning the authoritative deterministic result.
- **Persistence**: Ephemeral in-memory server history (capped at 100 records; document snapshots retained for latest 30 entries) paired with browser `localStorage` caching (`proofmatrix_history_cache_v2`). Real user investigations are separated from benchmark/test fixtures.

---

## Navigation Workspace (9 Views)

1. **Command Center** — Live API health, AI configuration status, real user investigations summary, and explicitly executed verification suite summaries (honest empty/unexecuted states until run).
2. **Investigations** — Core Context War evaluation workspace with explicit `Validate` check, strict 2-key contract verifier, clearly labeled `[Fixture]` dropdown, bulk JSON import (paste or `.json` upload), JSON/Markdown report export, and searchable/filterable History tab with individual and bulk delete.
3. **Evidence Intelligence** — Interactive authority hierarchy SVG graph with edge hover titles, connected relationship inspector, contradiction list, and evidence contribution rationale.
4. **Policy Intelligence** — Timeline distinguishing **Unresolved Equal-Authority Conflicts** from **Superseded / Precedence-Resolved Rules**, plus filters for Applicable, Superseded, Expired, Future, Drafts, and Waivers.
5. **AI Analysis** — Dedicated advisory Gemini workspace displaying deterministic authority verdict alongside structured AI summary, grounded explanation, fact classifications (`confirmed`, `inferred`, `uncertain`, `missing`, `contradictory`), policy observations, contradictions, missing info, exceptions, risk indicators, and reference-guard stats.
6. **Counterfactual Analysis** — Edit student facts, waivers, or policies and recompute live decision reversals and minimal evidence deltas.
7. **Adversarial Security** — Executes 136 independent adversarial tests across 11 categories with Expected vs. Actual outcomes.
8. **Reliability and Testing** — Runs 16 canonical benchmarks, seeded perturbation reliability tests, and an isolated custom test runner.
9. **Settings** — Theme and sidebar layout preferences, live API/AI configuration status (zero API key input fields), ephemeral storage disclosure, and API payload limits.

---

## Project Structure

```text
proofmatrix-ai/
├── functions/
│   └── api/
│       └── [[path]].ts        # Single Cloudflare Pages Functions catch-all for /api/*
├── public/
│   ├── favicon.svg            # Geometric verification-matrix SVG favicon
│   ├── _headers               # Security headers, API no-store & immutable asset caching
│   └── _redirects             # SPA fallback routing (/* /index.html 200)
├── shared/
│   ├── types.ts               # Shared TypeScript interfaces and API response contracts
│   ├── validation.ts          # 1 MB (UTF-8 bytes), 30-doc, dup-ID, 20k-char, 5-citation checks
│   ├── engine.ts              # Deterministic parser, precedence, temporal filter, exact minimizer
│   ├── ai.ts                  # Server-side Gemini advisory intelligence with timeout & grounding
│   ├── scenarios.ts           # Flagship 30-doc fixture + 16 canonical benchmarks
│   ├── adversarial.ts         # 136 independent adversarial tests across 11 categories
│   ├── reliability.ts         # Seeded perturbation suite (shuffle, relabel, noise, combined)
│   ├── store.ts               # Ephemeral in-memory investigation store (with delete by ID)
│   └── router.ts              # Runtime-agnostic Web Fetch API router for all 14 endpoints
├── src/
│   ├── components/
│   │   ├── Layout.tsx         # Collapsible 9-view sidebar, mobile drawer, BrandLogo, live status
│   │   ├── ui/                # BrandLogo, DecisionTag, custom SVG charts
│   │   └── views/             # All 9 production views
│   ├── lib/api.ts             # Same-origin relative API client (/api/*) + localStorage helpers
│   ├── App.tsx                # Root workspace shell (starts empty, no auto-run fake metrics)
│   └── index.css              # Tailwind v4 tokens and dual-theme configuration
├── tests/
│   └── run-all.ts             # Automated benchmark, adversarial, reliability, AI & API contract suite
├── server.ts                  # Local dev/preview adapter wrapping shared/router.ts
├── wrangler.toml              # Single Cloudflare Pages configuration (output: dist/, nodejs_compat)
├── .env.example               # Optional GEMINI_API_KEY and GEMINI_MODEL documentation
├── README.md
└── PROMPTS.md
```

---

## API Reference (Same-Origin `/api/*`)

| Method | Route | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns `{ status, service, version, aiConfigured, aiModel }` |
| `GET` | `/api/ai/status` | Reports Gemini configuration status & active model (never exposes secrets) |
| `POST` | `/api/ai/analyze` | Runs deterministic engine (authority) + advisory Gemini analysis; returns `503 AI_NOT_CONFIGURED` or `504 AI_TIMEOUT` with deterministic fallback on failure |
| `POST` | `/api/context-war` | **Exact hackathon contract** — returns strictly `{ "decision": "...", "evidence": [...] }` |
| `POST` | `/api/investigate` | Full decision trace, graph, timeline, conflicts, minimization stats; records to history |
| `GET` | `/api/investigations` | Returns ephemeral investigation history and storage disclosure |
| `DELETE` | `/api/investigations/:id` | Deletes a single investigation record by ID (`404` if not found) |
| `DELETE` | `/api/investigations` | Clears server-side investigation history |
| `GET` | `/api/tests/cases` | Lists canonical benchmark test cases |
| `POST` | `/api/tests/run` | Executes canonical benchmark suite |
| `POST` | `/api/tests/custom` | Validates and runs an isolated custom test case |
| `POST` | `/api/counterfactual` | Evaluates original vs. modified records and reports reversal + evidence delta |
| `POST` | `/api/tests/adversarial/run` | Runs 136 independent adversarial tests across 11 attack categories |
| `POST` | `/api/tests/reliability/run` | Runs deterministic seeded reliability perturbations |

### Validation & Limits
- Request body limit: **1 MB UTF-8 bytes** (`413 Payload Too Large`)
- Maximum documents: **30** (`400 Bad Request`)
- Duplicate document IDs: **Rejected** case-insensitively (`400 Bad Request`)
- Maximum document content length: **20,000 characters** (`400 Bad Request`)
- Maximum citations returned: **5 distinct valid document IDs**
- Malformed JSON: **Rejected** (`400 Bad Request`)

---

## Optional Server-Side AI Configuration

The deterministic decision engine works without any API key. To enable the advisory Gemini AI Analysis layer:

- **Local development**: Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, default `gemini-4-hydrogen`).
- **Cloudflare Pages production**: In your Cloudflare Pages project, add `GEMINI_API_KEY` as an **encrypted Secret** under **Settings → Variables and Secrets**. Never expose the key in frontend code or `VITE_*` variables.

---

## Local Installation & Testing

```bash
npm install
npm run test     # Executes benchmarks, 136 adversarial tests, reliability, AI/API & config checks
npm run lint     # TypeScript type-checking
npm run build    # Produces frontend output in dist/
npm run dev      # Starts local full-stack preview on http://localhost:3000
```

---

## Single Cloudflare Pages Deployment

1. Push the repository to GitHub.
2. In the Cloudflare Dashboard, open **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository and configure:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Optional: add `GEMINI_API_KEY` as a secret in **Settings → Variables and Secrets**.
5. Deploy. Cloudflare automatically builds `dist/` and deploys `functions/api/[[path]].ts` under one public origin.

Alternative via Wrangler CLI:

```bash
npm run build
npx wrangler pages deploy dist --project-name=proofmatrix-ai
```

---

## Public Endpoint Verification

Replace `<your-pages-url>` with your deployed Cloudflare Pages URL:

```bash
curl -I https://<your-pages-url>/
curl -s https://<your-pages-url>/api/health
curl -s https://<your-pages-url>/api/ai/status
curl -s -X POST https://<your-pages-url>/api/context-war \
  -H "Content-Type: application/json" \
  -d '{
    "question": "Is Priya Shah (STU-112) eligible for Acme Systems as of 2026-04-15?",
    "documents": [
      {"id": "D1", "content": "Draft Policy Proposal. Drive: Acme Systems. Status: Draft. Minimum CGPA: 6.0."},
      {"id": "D2", "content": "Final Placement Policy. Drive: Acme Systems. Issued: 2026-03-01. Minimum CGPA: 7.5."},
      {"id": "D3", "content": "Student Record. Student Name: Priya Shah. Student ID: STU-112. Current CGPA: 7.1."}
    ]
  }'
```

Expected Context War response:

```json
{"decision":"ineligible","evidence":["D2","D3"]}
```

---

## Honest Status Classification

- **Development complete**: Yes — 9-view production shell, demo experience removed, server-side Gemini layer with graceful fallback, shared deterministic engine, 14 same-origin API routes, 16 benchmarks, 136 adversarial tests, reliability arena, history replay/delete, JSON import, and report export.
- **Local build & automated tests verified**: Yes (`npm run test`, `npm run lint`, `npm run build`, Cloudflare Pages Functions `tsc`, and local `curl` checks; see `PROMPTS.md` for exact outputs).
- **Live upstream Gemini round-trip verified**: Not verified in this build sandbox — `ai.interactions.create` timed out after 25s (returning graceful `HTTP 504 AI_TIMEOUT` with valid deterministic fallback). Verify live Gemini completion with a reachable network and valid secret in your Cloudflare Pages deployment.
- **Deployment ready**: Configured via `wrangler.toml`, `functions/api/[[path]].ts`, `public/_headers`, `public/_redirects`, and `public/favicon.svg`.
- **Publicly deployed**: Not yet deployed publicly in this session.
