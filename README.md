# PROOFMATRIX AI

**Evidence. Intelligence. Decisions.**

PROOFMATRIX AI is an AI-assisted evidence-reasoning, policy-intelligence, and adversarial document analysis platform built for the **KLYMB.AI Context War** challenge.

The deterministic reasoning engine is the **sole authority** for eligibility verdicts and minimal evidence sets. An optional server-side **Google Gemini** intelligence layer provides advisory document summaries, fact classifications, policy observations, contradiction notes, and prompt-injection/risk indicators grounded in the verified deterministic decision.

The entire application—React 19 + Vite 8 frontend and all `/api/*` backend routes—is deployed through **one single Cloudflare Worker with Static Assets** (`proofmatrix`). No Cloudflare Pages project, separate Worker, Firebase, Supabase, or external database is required.

---

## Architecture Overview

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (dark navy default with light theme toggle), custom brand emblem/favicon, collapsible 9-section sidebar, interactive Evidence Relationship Graph, and responsive SVG charts.
- **Production Runtime (Cloudflare Workers with Static Assets)**:
  - Worker entry point: `worker/index.ts` (configured via `wrangler.toml`, Worker name `proofmatrix`).
  - Static assets: Vite production output in `./dist` served via `env.ASSETS` with `not_found_handling = "single-page-application"` for SPA routes and direct page refreshes.
  - API routing: `run_worker_first = ["/api/*"]` sends every `/api/*` request directly to `handleApiRequest(request, env)` in `shared/router.ts` (pure Web Fetch API — zero Express in the Workers bundle).
  - Bindings: `env.ASSETS` (static assets) and `env.APP_NAME` (`"PROOFMATRIX AI"`). Secret `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) are read server-side from Worker environment bindings.
- **Local Dev Server**: Express adapter (`server.ts`, with `dotenv/config`) wrapping the exact same `handleApiRequest` function on port 3000 with Vite middleware for local development.
- **Deterministic Decision Engine (`shared/engine.ts`)**: 100% deterministic, reproducible TypeScript rule extraction, authority precedence ranking, temporal validity filtering, conflict detection, and exact combinatorial evidence minimization. Zero LLMs participate in eligibility verdicts.
- **Advisory AI Layer (`shared/ai.ts`)**: Server-side `@google/genai` Interactions API integration (`ai.interactions.create`, default model `gemini-4-hydrogen`, `store: false`, strict JSON schema `response_format`, `<untrusted_document>` XML isolation, document-ID grounding sanitizer, and 25s request timeout returning `504 AI_TIMEOUT`). Fails gracefully with `503 AI_NOT_CONFIGURED` when `GEMINI_API_KEY` is absent while still returning the authoritative deterministic result.
- **Persistence**: Ephemeral in-memory server/isolate history (capped at 100 records; document snapshots retained for latest 30 entries) paired with browser `localStorage` caching (`proofmatrix_history_cache_v2`). Real user investigations are separated from benchmark/test fixtures.

---

## Navigation Workspace (9 Views)

1. **Command Center** — Live API health, AI configuration status, real user investigations summary, and explicitly executed verification suite summaries.
2. **Investigations** — Core Context War evaluation workspace with explicit `Validate` check, strict 2-key contract verifier, clearly labeled `[Fixture]` dropdown, bulk JSON import (paste or `.json` upload), JSON/Markdown report export, and searchable/filterable History tab with individual and bulk delete.
3. **Evidence Intelligence** — Interactive authority hierarchy SVG graph with edge hover titles, connected relationship inspector, contradiction list, and evidence contribution rationale.
4. **Policy Intelligence** — Timeline distinguishing **Unresolved Equal-Authority Conflicts** from **Superseded / Precedence-Resolved Rules**, plus filters for Applicable, Superseded, Expired, Future, Drafts, and Waivers.
5. **AI Analysis** — Dedicated advisory Gemini workspace displaying the authoritative deterministic verdict alongside structured AI summary, grounded explanation, fact classifications, policy observations, contradictions, missing info, exceptions, risk indicators, and reference-guard stats.
6. **Counterfactual Analysis** — Edit student facts, waivers, or policies and recompute live decision reversals and minimal evidence deltas.
7. **Adversarial Security** — Executes 136 independent adversarial tests across 11 categories with Expected vs. Actual outcomes.
8. **Reliability and Testing** — Runs 16 canonical benchmarks, seeded perturbation reliability tests, and an isolated custom test runner.
9. **Settings** — Theme and sidebar layout preferences, live API/AI configuration status (zero API key input fields), ephemeral storage disclosure, and API payload limits.

---

## Project Structure

```text
proofmatrix-ai/
├── worker/
│   └── index.ts               # Cloudflare Worker entry point (/api/* -> router, else env.ASSETS)
├── public/
│   ├── favicon.svg            # Geometric verification-matrix SVG favicon
│   └── _headers               # Security headers, API no-store & immutable asset caching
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
│   └── run-all.ts             # Automated benchmark, adversarial, reliability, AI, Worker & API checks
├── server.ts                  # Local dev/preview adapter wrapping shared/router.ts
├── wrangler.toml              # Cloudflare Worker with Static Assets config (name: proofmatrix)
├── bun.lock                   # Bun lockfile synced with package.json (includes wrangler)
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

## Local Commands (Bun-Compatible)

```bash
bun install            # Install dependencies (synced with bun.lock)
bun run dev            # Local full-stack dev server on http://localhost:3000
bun run typecheck      # TypeScript validation (tsc --noEmit)
bun run build          # Production Vite build into ./dist
bun run test           # Benchmarks, 136 adversarial tests, reliability, Worker & API checks
bun run worker:check   # Validate Worker bundle & static assets (wrangler deploy --dry-run)
bun run preview        # Local Cloudflare Worker preview (wrangler dev)
bun run deploy         # Deploy Worker + static assets (wrangler deploy)
```

---

## Cloudflare Workers Deployment Settings

For the Git-integrated Cloudflare Worker named `proofmatrix` connected to `manoj262610f/proofmatrix-`:

- **Build command**: `bun run build`
- **Deploy command**: `npx wrangler deploy`
- **Root directory**: `/`
- **Production branch**: `main`

### Secrets & Environment Variables

Configure under **Cloudflare Dashboard → Workers & Pages → `proofmatrix` → Settings → Variables and Secrets**:

- `GEMINI_API_KEY` (**Secret**, optional) — Enables advisory server-side Gemini analysis on `/api/ai/analyze`. Deterministic decisions work without it.
- `GEMINI_MODEL` (**Plaintext variable**, optional) — Defaults to `gemini-4-hydrogen`.
- `APP_NAME` (already set in `wrangler.toml`) — `"PROOFMATRIX AI"`.

Or via CLI:

```bash
npx wrangler secret put GEMINI_API_KEY
```

---

## Public Endpoint Verification

Replace `<your-workers-url>` with your deployed `*.workers.dev` (or custom domain) URL:

```bash
curl -I https://<your-workers-url>/
curl -I https://<your-workers-url>/investigations
curl -s https://<your-workers-url>/api/health
curl -s https://<your-workers-url>/api/ai/status
curl -s -X POST https://<your-workers-url>/api/context-war \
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
