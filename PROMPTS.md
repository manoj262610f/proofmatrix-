# PROOFMATRIX AI — AI Development & Disclosure Log (`PROMPTS.md`)

## Honest Disclosure

- **Original Work**: All fictional placement scenarios, benchmark suites, adversarial cases, deterministic reasoning engine rules, UI components, and Cloudflare Pages Functions routing were built specifically for the KLYMB.AI Context War hackathon challenge.
- **AI Assistance**: An AI coding assistant was used for planning, architecture design, TypeScript implementation, red-team auditing, regression test authoring, and documentation.
- **Deterministic Runtime Guarantee**: The PROOFMATRIX AI decision engine does **not** call any external LLM or generative AI API to determine eligibility. Every verdict and minimal evidence set is produced deterministically by pure TypeScript rule extraction, authority ranking, temporal validity filtering, conflict detection, and exact combinatorial evidence minimization.
- **Fictional Data**: All student names, IDs, placement drives, circulars, and waivers across the 30-document scenario, 16 canonical benchmarks, and 136 adversarial test cases are entirely fictional.
- **Deployment Honesty**: Local automated tests, TypeScript linting, Vite build, Cloudflare Pages Functions type-check, and local Express live `curl` checks were executed and passed. No public GitHub push or public Cloudflare Pages deployment has been executed in this session.

---

## Chronological Development Log

### 1. Original User Requirements (Master Specification)
- Product: **PROOFMATRIX AI** ("Evidence. Intelligence. Decisions.") for the KLYMB.AI Context War challenge.
- Architecture constraint: **One single Cloudflare Pages deployment** (`dist/` frontend + `functions/api/[[path]].ts` Pages Functions under `/api/*`, same-origin relative requests, no separate Worker, no Firebase, no Supabase, no paid database, no Cloud Run).
- Strict public contract for `POST /api/context-war`: **exact two JSON properties** `{ "decision": "eligible" | "ineligible" | "insufficient_info", "evidence": string[] }`, at most 5 distinct valid document IDs, smallest sufficient evidence set, no explanations or extra keys.
- Required endpoints: `GET /api/health`, `POST /api/context-war`, `POST /api/investigate`, `GET /api/investigations`, `DELETE /api/investigations`, `GET /api/tests/cases`, `POST /api/tests/run`, `POST /api/tests/custom`, `POST /api/counterfactual`, `POST /api/tests/adversarial/run`, `POST /api/tests/reliability/run`.
- Deterministic policy rules covering final vs. draft precedence, official corrections, disqualifiers, missing evidence, unresolved equal-authority conflicts, expired policies, and future-effective policies.

### 2. Clarifying Design Decisions
- **Landing view**: Command Center dashboard overview.
- **Theme**: Dark navy default with Light/Dark theme toggle.
- **History persistence**: Ephemeral in-memory server store plus browser `localStorage` cache (explicitly disclosed in UI).
- **Preloaded depth**: Full 30-document placement scenario plus 100+ independent adversarial cases.

### 3. Initial Build Issues Discovered & Fixed
1. **Initial test run failed (`13/16` benchmarks, `52/64` reliability)**:
   - *Cause A*: CGPA regex did not match `"revised to"` between `minimum CGPA` and the numeric value.
   - *Cause B*: Partial corrigendum `D3` (`"Supersedes D1 on CGPA threshold... All other eligibility clauses remain active."`) marked all of `D1` superseded, wiping out non-CGPA rules.
   - *Fix*: Broadened CGPA wording regex and added `isPartialOverride` check in `shared/engine.ts`.
2. **Initial `BM-01` failure (`15/16` benchmarks, `60/64` reliability)**:
   - *Cause*: `extractDriveNameFromText` lacked case-insensitive matching on `Drive: Vertex Cloud.`, leaving `driveScope` undefined and letting unrelated company policies leak into the drive evaluation.
   - *Fix*: Added `/i` flag on the label regex and broadened waiver relaxation parsing. Result reached `16/16` benchmarks, `110/110` adversarial, `64/64` reliability.
3. **Initial TypeScript check (`tsc --noEmit`) failed**:
   - Wrong relative import path in `src/components/ui/DecisionBadge.tsx` (`../../shared/types.ts` → `../../../shared/types.ts`).
   - Missing `status: 'pending'` on 7 entries in `INITIAL_STEPS` inside `src/components/views/JudgeDemoView.tsx`.
   - *Fix*: Updated import path and step initializers; `npx tsc --ignoreConfig ... functions/api/[[path]].ts` returned exit 0.

### 4. Follow-Up Improvement Priorities ("Grill Me" Turn)
- Highest priority: Harden engine for unseen judge phrasing.
- Blind spots to close: Natural-language paraphrase and implicit policy dates.
- Workspace workflows: Reopen past investigations from history, bulk JSON import (paste or `.json` file upload), and JSON/Markdown audit report export.
- Test suite expansion: Keep existing 110 adversarial tests plus realistic paraphrase / implicit-date regression cases.
- Edge hardening: Cloudflare security headers (`public/_headers`), clean SPA fallback (`public/_redirects`), and strict API edge validation checks.

### 5. Critical Red-Team Audit — Actual Failures Discovered & Fixed

All issues below were reproduced directly against the running TypeScript engine:

1. **Negation-shadowing bugs on student facts (`P12`, `P13`, `P27`)**:
   - *Reproducible examples*:
     - `"Does not have an active disciplinary hold."` → returned `insufficient_info` (`missing_evidence`) instead of `eligible`.
     - `"Has not completed a summer internship."` → returned `insufficient_info` (`missing_evidence`) instead of `ineligible`.
     - `"Does not hold any active job offer."` → returned `insufficient_info` (`missing_evidence`) instead of `eligible` (`ADV-PAR-08` still failed after the first patch because only a single adjective was allowed before `offer`, failing on `"active job offer"`).
   - *Fix*: Reordered negation checks strictly ahead of positive checks for active offers, disciplinary hold, and internship status in `shared/engine.ts`, and changed the offer adjective group to allow stacked modifiers (`(?:(?:active|existing|prior|full[- ]time|job|placement)\s+)*offers?`).

2. **Identity collision & case-sensitive label extraction (`P19`, `P20`, `ADV-PAR-04`, `ADV-PAR-05`)**:
   - *Reproducible examples*:
     - Question `"Is Aarav Mehta eligible for CloudX as of 2026-04-15?"` with `D2` (`Student Name: Aarav Sharma. Student ID: STU-999.`) and `D3` (`Student Name: Aarav Mehta. Student ID: STU-104.`) → returned `insufficient_info` citing `["D2", "D3"]` instead of `ineligible`.
     - Question `"Is Karan eligible for NeoCorp as of 2026-04-15?"` with `D3` waiver for `Karan Singh (STU-31)` → returned `eligible` citing `["D1", "D2", "D3"]` instead of `ineligible`.
   - *Root cause discovered during re-test*: `extractStudentNames` and `extractQuestionTarget` omitted case-insensitive matching on prefixes (`Student Name:`, `Is`, `Can`, `Approved for`), causing `studentNames: []` and `targetStudent: undefined` on capitalized input sentences.
   - *Fix*: Made label prefixes case-insensitive while strictly validating capitalized proper-name words and stop-words; tightened `docMatchesStudent` so ID mismatches reject immediately and full-name / single-name queries cannot collide with a different full name.

3. **Implicit drive scope without colon (`P29`, `ADV-PAR-09`)**:
   - *Reproducible example*: `D1` (`"Placement Policy for SynthAI. Minimum CGPA: 7.0."`) and `D2` (`"Placement Policy for MegaCorp. Minimum CGPA: 9.5."`) with question for `SynthAI` → returned `insufficient_info` citing `["D1", "D2", "D3"]` instead of `eligible` (`driveScope` remained `undefined` because the prefix regex matched only lowercase `placement policy`).
   - *Fix*: Updated `extractDriveNameFromText` to match capitalized and lowercase prefixes (`[Pp]lacement\s+[Pp]olicy`, etc.) before capturing the drive name.

4. **Official correction to a student record treated as equal-authority conflict (`R8`)**:
   - *Reproducible example*:
     - `D1`: `"Final Placement Policy. Drive: CoreSys. Minimum CGPA: 7.5."`
     - `D2`: `"Student Record. Student Name: Dev. Student ID: STU-50. Issued: 2026-01-10. Current CGPA: 6.9."`
     - `D3`: `"Official Correction. Student Record. Student Name: Dev. Student ID: STU-50. Issued: 2026-03-10. Current CGPA: 8.2."`
     - *Observed failure*: Returned `insufficient_info` (`"Conflicting student fact records found with equal authority"`) citing `["D2", "D3"]` because `isStudentRecordMarker` ran before `isOfficialCorrection` and `recordFact` ignored authority rank and `supersedesIds`.
   - *Fix*: Classified official corrections targeting student records as `authority: 'student_record'` with `authorityRank: 50` (and role summary `"Official record correction"`), filtered out expired/future/spoofed student records, and updated `recordFact` to resolve conflicts deterministically (order-invariant) by higher `authorityRank`, explicit `supersedesIds`, or strictly newer `issuedDate` among official corrections, while keeping equal-authority plain student record disagreements as `insufficient_info`. Added `ADV-PAR-26` (reverse document order) as a regression test.

5. **Dashboard chart truncation & Cloudflare configuration cleanup**:
   - `CommandCenterView.tsx` and `AdversarialLabView.tsx` sliced `categorySummary` at `(0, 5)` / `(5, 10)`, which would hide the 11th category (`Paraphrases & implicit dates`). Changed to dynamic midpoint split (`Math.ceil(len / 2)`) and replaced hardcoded `110` / `10` labels across UI and router.
   - Removed redundant `/api/* /api/:splat 200` from `public/_redirects` (leaving only `/* /index.html 200`).
   - Added `public/_headers` with `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `/api/*` `Cache-Control: no-store`, and `/assets/*` immutable caching. (Intentionally omitted `X-Frame-Options: DENY` so iframe preview environments continue rendering properly.)
   - Added `Referrer-Policy: strict-origin-when-cross-origin` to API responses in `shared/router.ts`.

6. **Workspace usability features implemented**:
   - Reopenable investigation history (server ephemeral store and browser cache retain bounded `documents` + `evaluationDate` snapshots for the most recent 30 entries; clicking a row in Command Center reloads the scenario and re-runs `/api/investigate`).
   - Bulk JSON import modal in Context War workspace (supports paste or `.json` file upload with client validation matching server limits).
   - Audit report export (`Export JSON` and `Export MD` download buttons in the verdict panel).

---

## Actual Verification Results (Final Run)

### 1. Automated Suite (`npm run test`)
- **Benchmarks**: `16/16 passed | Decision: 100% | Evidence: 100% | Contract: 100% | 140.96ms`
- **Adversarial Suite**: `136/136 passed | Decision: 100% | Evidence: 100% | Contract: 100% | 93.62ms` (110 core cases + 26 paraphrase, implicit-date, identity-collision, negation, and official-correction regression cases across 11 categories)
- **Seeded Reliability Stress**: `64/64 passed | Invariance: 100% | EvidenceValid: 100% | AvgLatency: 1.09ms | MaxEv: 4`
- **API Contract, Edge & Config Checks**:
  - `GET /api/health` + `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store` → `OK`
  - `POST /api/context-war` (30-doc canonical scenario) → `{"decision":"eligible","evidence":["D3","D6","D7","D1"]}` (exact 2 keys)
  - Malformed JSON → `HTTP 400 OK`
  - Strict edge payloads (JSON array body, JSON null body, whitespace question, missing documents, non-string doc content) → `HTTP 400 OK`
  - Duplicate doc ID (case-insensitive) → `HTTP 400 OK`
  - Max 30 documents (`31` rejected) → `HTTP 400 OK`
  - Max 20,000 char document content → `HTTP 400 OK`
  - Max 1 MB payload limit (ASCII + multibyte UTF-8 where `string.length < 1 MB` but byte size `> 1 MB`) → `HTTP 413 OK`
  - `POST /api/investigate` (with 30-doc replay snapshot) + `GET` + `DELETE /api/investigations` → `OK`
  - `POST /api/counterfactual` reversal (`eligible` → `ineligible`) → `OK`
  - CORS preflight (`204`) & unknown route (`404`) → `OK`
  - `public/_headers` & `public/_redirects` sanity checks → `OK`

### 2. Build, Lint & Edge Function Type-Checks
- `compile_applet` (`vite build`): `Build succeeded - the applet is compiled`
- `lint_applet` (`tsc --noEmit`): `Linting completed successfully`
- `npx tsc --ignoreConfig --noEmit --skipLibCheck --module ESNext --moduleResolution bundler --target ES2022 --allowImportingTsExtensions 'functions/api/[[path]].ts'`: exit code `0` (no errors)

### 3. Live Local Server Checks (`http://127.0.0.1:3000`)
- `GET /` → `HTTP 200 text/html`
- `GET /api/health` → `HTTP/1.1 200 OK`, `cache-control: no-store`, `referrer-policy: strict-origin-when-cross-origin`, `x-content-type-options: nosniff`, `{"status":"ok","service":"PROOFMATRIX AI"}`
- `POST /api/context-war` (draft vs. final CGPA) → `{"decision":"ineligible","evidence":["D2","D3"]}`
- `POST /api/context-war` (official student record correction in reverse order) → `{"decision":"eligible","evidence":["D1","D3"]}`

- **AI Integration Honesty (v2.0.0)**: A server-side advisory Gemini layer (`shared/ai.ts`, `@google/genai` `ai.interactions.create`, default model `gemini-4-hydrogen`, `store: false`) was added while keeping the deterministic engine as the sole authority for eligibility decisions. In this build sandbox container, `GEMINI_API_KEY` is present in the runtime environment (`aiConfigured: true`), but live outbound calls to `ai.interactions.create` remained pending past 10s (and hit the 25s timeout returning `HTTP 504 AI_TIMEOUT` with deterministic fallback). Therefore, live upstream Gemini completion is **not** claimed as verified in this session.

---

## Chronological Development Log

### 6. Production Refinement & AI Layer Integration (v2.0.0)
- **Demo Experience Removed**: Deleted `src/components/views/JudgeDemoView.tsx`, removed Judge Demo navigation and buttons, changed initial workspace state to empty (`question: ''`, `documents: []`, `latestResult: null`), stopped auto-running benchmark/adversarial/reliability suites on mount, and separated real user investigations (`source !== 'benchmark'`) from test fixtures.
- **Brand Identity & 9-View Shell**: Added `public/favicon.svg` and `src/components/ui/BrandLogo.tsx`, linked favicon and `theme-color` in `index.html`, and rebuilt `src/components/Layout.tsx` with a collapsible desktop sidebar and 9 exact views: Command Center, Investigations, Evidence Intelligence, Policy Intelligence, AI Analysis, Counterfactual Analysis, Adversarial Security, Reliability and Testing, and Settings.
- **Server-Side Gemini Layer (`shared/ai.ts`)**: Added `GET /api/ai/status` and `POST /api/ai/analyze` with XML-delimited `<untrusted_document>` prompt-injection isolation, strict JSON schema `response_format`, reference-ID grounding sanitization (`droppedUnverifiedReferences`), no client-side secrets or API key input forms, and `env` binding forwarding inside `functions/api/[[path]].ts`.
- **Additional API & View Enhancements**:
  - Updated `GET /api/health` to `{ status, service, version, aiConfigured, aiModel }`.
  - Added `DELETE /api/investigations/:id` (`404` for unknown ID) and per-row delete controls in UI.
  - Added `src/components/views/AiAnalysisView.tsx` and `src/components/views/SettingsView.tsx`.
  - Updated `EvidenceGraphView.tsx` (`'context-war'` → `'investigations'`, SVG edge `<title>` tooltips, connected relationships inspector) and `CounterfactualView.tsx` (honest empty state).
  - Updated `wrangler.toml` with `compatibility_flags = ["nodejs_compat"]`, `server.ts` with `import 'dotenv/config';`, `.env.example` with `GEMINI_MODEL`, and `package.json` to `proofmatrix-ai@2.0.0`.
- **Bug Discovered & Fixed During Verification (`shared/ai.ts`)**:
  - The first `npm run test` run timed out after `[API] GET /api/ai/status (configured=true) -> OK` because `readEnvValue` fell through from an explicit empty binding `{ GEMINI_API_KEY: '' }` to `process.env.GEMINI_API_KEY`, AND `ai.interactions.create` had no request timeout.
  - *Fix*: Updated `readEnvValue` to respect own-property overrides on `env` bindings, lowered `MAX_RETRIES` to `1`, and wrapped `ai.interactions.create` in a `25_000ms` timeout returning `HTTP 504 AI_TIMEOUT` with deterministic fallback.

---

## Actual Verification Results (v2.0.0 Final Run)

### 1. Automated Suite (`npm run test`)
```text
> proofmatrix-ai@2.0.0 test
> tsx tests/run-all.ts
=== PROOFMATRIX AI — Automated Verification Suite ===
[Benchmarks] 16/16 passed | Decision: 100% | Evidence: 100% | Contract: 100% | 124.82ms
[Adversarial] 136/136 passed | Decision: 100% | Evidence: 100% | Contract: 100% | 97.96ms
[Reliability] 64/64 passed | Invariance: 100% | EvidenceValid: 100% | AvgLatency: 2.45ms | MaxEv: 4
[API] GET /api/health (v2.0.0, aiConfigured=true) + security headers -> OK
[API] GET /api/ai/status (configured=true) -> OK
[API] POST /api/ai/analyze (unconfigured binding) -> HTTP 503 AI_NOT_CONFIGURED + deterministic fallback OK
[API] POST /api/context-war (30-doc) -> {"decision":"eligible","evidence":["D3","D6","D7","D1"]}
[API] Malformed JSON -> HTTP 400 OK
[API] Strict edge payloads (5 cases) -> HTTP 400 OK
[API] Duplicate doc ID rejection -> HTTP 400 OK
[API] Max 30 documents enforcement -> HTTP 400 OK
[API] Max 20,000 char content enforcement -> HTTP 400 OK
[API] Max 1 MB payload limit (ASCII + multibyte UTF-8) -> HTTP 413 OK
[API] Investigations record/list/delete-one/404/clear -> OK
[API] POST /api/counterfactual reversal -> OK
[API] CORS preflight & 404 handling -> OK
[Config] public/_headers, public/_redirects & public/favicon.svg -> OK
ALL TESTS PASSED SUCCESSFULLY.
```

### 2. Build, Lint & Edge Function Type-Checks
- `compile_applet` (`vite build`): `Build succeeded - the applet is compiled`
- `lint_applet` (`tsc --noEmit`): `Linting completed successfully`
- `npx tsc --ignoreConfig --noEmit --skipLibCheck --module ESNext --moduleResolution bundler --target ES2022 --allowImportingTsExtensions 'functions/api/[[path]].ts'`: exit code `0` (no output)

### 3. Live Local Server Checks (`http://127.0.0.1:3000`)
- `GET /` → `HTTP 200 text/html`
- `GET /favicon.svg` → `HTTP 200 image/svg+xml`
- `GET /api/health` → `HTTP/1.1 200 OK`, `cache-control: no-store`, `referrer-policy: strict-origin-when-cross-origin`, `x-content-type-options: nosniff`, `{"status":"ok","service":"PROOFMATRIX AI","version":"2.0.0","aiConfigured":true,"aiModel":"gemini-4-hydrogen"}`
- `GET /api/ai/status` → `{"configured":true,"provider":"gemini","model":"gemini-4-hydrogen","configuredModelDefault":"gemini-4-hydrogen","status":"configured","message":"Gemini AI assistance is configured using model \"gemini-4-hydrogen\" (server-side). Deterministic engine remains the decision authority."}`
- `POST /api/context-war` (draft vs. final CGPA) → `{"decision":"ineligible","evidence":["D2","D3"]}`
- `POST /api/ai/analyze` (live sandbox check) → `status: 504`, `configured: true`, `available: false`, `code: 'AI_TIMEOUT'`, `deterministicDecision: 'ineligible'`, `deterministicEvidence: ['D2', 'D3']` (graceful fallback verified; live upstream Gemini response did not finish within the 25s timeout in this sandbox).

### 4. Status Honesty
- **Development complete**: Yes.
- **Local build & deterministic/API tests verified**: Yes (recorded verbatim above).
- **Live upstream Gemini response verified**: No (`HTTP 504 AI_TIMEOUT` in this sandbox; requires verification on reachable deployment network).
- **Deployment ready**: Yes (`wrangler.toml`, `functions/api/[[path]].ts`, `public/_headers`, `public/_redirects`, `public/favicon.svg`).
- **Publicly deployed**: Not yet deployed publicly.
- **Public production tests passed**: Pending public deployment URL.

---

### 7. Cloudflare Workers Deployment Repair (v2.0.0)
- **Root Cause**: `wrangler.toml` used `pages_build_output_dir = "dist"` and `functions/api/[[path]].ts` (Cloudflare Pages configuration) with no `main` Worker entry point and no `[assets]` block. Running `npx wrangler deploy` on the Cloudflare Worker `proofmatrix` therefore failed with `Missing entry-point to Worker script or to assets directory` and `It seems that you have run wrangler deploy on a Pages project`.
- **Changes Made**:
  - Created `worker/index.ts` as the Cloudflare Worker entry point routing `/api` and `/api/*` directly to `handleApiRequest(request, env)` (no Express in the Workers runtime) and serving Vite `./dist` assets with SPA fallback via `env.ASSETS`.
  - Replaced `wrangler.toml` Pages config with Workers + Static Assets config: `name = "proofmatrix"`, `main = "worker/index.ts"`, `compatibility_date = "2026-01-01"`, `compatibility_flags = ["nodejs_compat"]`, `[assets]` (`directory = "./dist"`, `binding = "ASSETS"`, `not_found_handling = "single-page-application"`, `run_worker_first = ["/api/*"]`), and `[vars]` (`APP_NAME = "PROOFMATRIX AI"`).
  - Removed legacy `functions/api/[[path]].ts` and `public/_redirects` (SPA fallback is handled natively by `not_found_handling = "single-page-application"`).
  - Added `wrangler` (`^4.176.0`) to `devDependencies` (synced in `bun.lock`) and added `preview: "wrangler dev"`, `deploy: "wrangler deploy"`, `worker:check: "wrangler deploy --dry-run"`, `typecheck: "tsc --noEmit"`, and `build: "NODE_ENV=production vite build"` scripts.
  - Updated `tsconfig.json` (removed `"functions"` exclude so `worker/index.ts` is typechecked), `.gitignore` (added `.wrangler/`), `.env.example`, `shared/ai.ts`, `shared/store.ts`, `src/components/views/AiAnalysisView.tsx`, `src/components/views/SettingsView.tsx`, `tests/run-all.ts`, and `README.md` to reflect Cloudflare Workers accurately.
- **Verification Results**:
  - `bun install`: `Checked 238 installs across 375 packages (no changes) [16.00ms]` (`wrangler@4.176.0` verified in `bun.lock`).
  - `bun run typecheck`: exit code `0`.
  - `NODE_ENV=production bun run build`: `dist/index.html` (`1.70 kB`), `dist/assets/index-4wPjKyJO.css` (`46.06 kB`), `dist/assets/index--NE8Tr3s.js` (`376.32 kB` / `98.40 kB` gzip). Zero `@google/genai` or API key leaks in `dist/`.
  - `bun run test`: `16/16` benchmarks, `136/136` adversarial, `64/64` reliability, all API/AI/Worker routing/config checks passed.
  - `npx wrangler deploy --dry-run`: exit code `0`, `Read 6 files from the assets directory /app/applet/dist`, `Total Upload: 1199.48 KiB / gzip: 171.63 KiB`, bindings `env.ASSETS` and `env.APP_NAME`. Zero Pages warnings, zero `express`/`dotenv`/`node:fs`/`createViteServer` references in the Worker bundle.
  - **Sandbox limitation (honest note)**: Running `npx wrangler dev --local` inside this sandbox container exited with `*** Received signal #4: Illegal instruction` inside `workerd-linux-64` (CPU instruction compatibility of the container VM). Live `workerd` HTTP preview should be tested on a standard machine or after deploying to Cloudflare.
  - **GitHub push status**: This container has no `.git` repository or GitHub write access (`fatal: not a git repository`), so no push to `manoj262610f/proofmatrix-` (`main`) was performed from the shell. Use AI Studio's GitHub sync action to push the updated files.


