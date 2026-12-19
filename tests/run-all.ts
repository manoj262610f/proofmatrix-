import assert from 'node:assert/strict';
import { BENCHMARK_CASES, CANONICAL_30_DOC_SCENARIO } from '../shared/scenarios.ts';
import { getAdversarialCases, runTestSuite } from '../shared/adversarial.ts';
import { runReliabilitySuite } from '../shared/reliability.ts';
import { handleApiRequest } from '../shared/router.ts';
import { LIMITS } from '../shared/validation.ts';

async function run() {
  console.log('=== PROOFMATRIX AI — Automated Verification Suite ===\n');

  // 1. Canonical Benchmarks
  const bm = runTestSuite('Canonical Benchmarks', BENCHMARK_CASES);
  console.log(
    `[Benchmarks] ${bm.passed}/${bm.total} passed | Decision: ${bm.decisionAccuracy}% | Evidence: ${bm.evidenceAccuracy}% | Contract: ${bm.contractCompliance}% | ${bm.durationMs}ms`
  );
  for (const r of bm.results.filter((x) => !x.passed)) {
    console.error(`  FAIL ${r.id} ${r.name}: ${r.reason}`);
  }
  assert.equal(bm.failed, 0, `Expected 0 benchmark failures, got ${bm.failed}`);

  // 2. Adversarial Suite (136 independent cases across 11 categories)
  const advCases = getAdversarialCases();
  assert.ok(advCases.length >= 136, `Expected >= 136 adversarial cases, got ${advCases.length}`);
  const adv = runTestSuite('Adversarial Intelligence Lab', advCases);
  console.log(
    `[Adversarial] ${adv.passed}/${adv.total} passed | Decision: ${adv.decisionAccuracy}% | Evidence: ${adv.evidenceAccuracy}% | Contract: ${adv.contractCompliance}% | ${adv.durationMs}ms`
  );
  for (const r of adv.results.filter((x) => !x.passed)) {
    console.error(`  FAIL ${r.id} ${r.name}: ${r.reason}`);
  }
  assert.equal(adv.failed, 0, `Expected 0 adversarial failures, got ${adv.failed}`);

  // 3. Seeded Reliability Stress
  const rel = runReliabilitySuite(20260415, 64);
  console.log(
    `[Reliability] ${rel.passedTrials}/${rel.totalTrials} passed | Invariance: ${rel.invarianceRate}% | EvidenceValid: ${rel.evidenceValidityRate}% | AvgLatency: ${rel.avgDurationMs}ms | MaxEv: ${rel.maxEvidenceObserved}`
  );
  assert.equal(rel.failedTrials, 0, `Expected 0 reliability failures, got ${rel.failedTrials}`);
  assert.ok(rel.maxEvidenceObserved <= 5, 'Evidence count must never exceed 5');

  // 4. Direct API Router Contract, Security Headers & Boundary Tests
  const base = 'https://proofmatrix-ai.pages.dev';

  // GET /api/health + security headers
  const healthRes = await handleApiRequest(new Request(`${base}/api/health`));
  assert.equal(healthRes.status, 200);
  assert.equal(healthRes.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(healthRes.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(healthRes.headers.get('Cache-Control'), 'no-store');
  const healthJson = (await healthRes.json()) as {
    status: string;
    service: string;
    version: string;
    aiConfigured: boolean;
    aiModel: string | null;
  };
  assert.equal(healthJson.status, 'ok');
  assert.equal(healthJson.service, 'PROOFMATRIX AI');
  assert.equal(typeof healthJson.version, 'string');
  assert.equal(typeof healthJson.aiConfigured, 'boolean');
  console.log(`[API] GET /api/health (v${healthJson.version}, aiConfigured=${healthJson.aiConfigured}) + security headers -> OK`);

  // GET /api/ai/status (must never expose secret keys)
  const aiStatusRes = await handleApiRequest(new Request(`${base}/api/ai/status`));
  assert.equal(aiStatusRes.status, 200);
  const aiStatusJson = (await aiStatusRes.json()) as Record<string, unknown>;
  assert.equal(aiStatusJson.provider, 'gemini');
  assert.equal(typeof aiStatusJson.configured, 'boolean');
  assert.equal(aiStatusJson.apiKey, undefined);
  console.log(`[API] GET /api/ai/status (configured=${String(aiStatusJson.configured)}) -> OK`);

  // POST /api/ai/analyze with explicit empty env -> honest 503 AI_NOT_CONFIGURED + deterministic fallback
  const aiUnconfRes = await handleApiRequest(
    new Request(`${base}/api/ai/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CANONICAL_30_DOC_SCENARIO),
    }),
    { GEMINI_API_KEY: '' }
  );
  const aiUnconfJson = (await aiUnconfRes.json()) as {
    configured: boolean;
    available: boolean;
    code?: string;
    deterministicDecision: string;
    deterministicEvidence: string[];
  };
  assert.equal(aiUnconfRes.status, 503);
  assert.equal(aiUnconfJson.configured, false);
  assert.equal(aiUnconfJson.available, false);
  assert.equal(aiUnconfJson.code, 'AI_NOT_CONFIGURED');
  assert.equal(aiUnconfJson.deterministicDecision, 'eligible');
  assert.ok(Array.isArray(aiUnconfJson.deterministicEvidence) && aiUnconfJson.deterministicEvidence.length <= 5);
  console.log('[API] POST /api/ai/analyze (unconfigured binding) -> HTTP 503 AI_NOT_CONFIGURED + deterministic fallback OK');

  // POST /api/context-war strict 2-key response
  const cwRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CANONICAL_30_DOC_SCENARIO),
    })
  );
  assert.equal(cwRes.status, 200);
  const cwJson = (await cwRes.json()) as Record<string, unknown>;
  assert.deepEqual(Object.keys(cwJson).sort(), ['decision', 'evidence'], 'Response must contain ONLY decision and evidence');
  assert.equal(cwJson.decision, 'eligible');
  assert.ok(Array.isArray(cwJson.evidence) && cwJson.evidence.length <= 5);
  console.log(`[API] POST /api/context-war (30-doc) -> ${JSON.stringify(cwJson)}`);

  // Malformed JSON
  const malRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json',
    })
  );
  assert.equal(malRes.status, 400);
  console.log('[API] Malformed JSON -> HTTP 400 OK');

  // Strict edge payload rejections
  const edgePayloads: Array<[string, string]> = [
    ['JSON array body', '[]'],
    ['JSON null body', 'null'],
    ['Whitespace question', JSON.stringify({ question: '   ', documents: [{ id: 'D1', content: 'x' }] })],
    ['Missing documents', JSON.stringify({ question: 'Is A eligible?' })],
    ['Non-string doc content', JSON.stringify({ question: 'Is A eligible?', documents: [{ id: 'D1', content: 123 }] })],
  ];
  for (const [label, body] of edgePayloads) {
    const res = await handleApiRequest(
      new Request(`${base}/api/context-war`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
    );
    assert.equal(res.status, 400, `Expected HTTP 400 for ${label}, got ${res.status}`);
  }
  console.log(`[API] Strict edge payloads (${edgePayloads.length} cases) -> HTTP 400 OK`);

  // Duplicate document IDs
  const dupRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'Is A eligible?',
        documents: [
          { id: 'D1', content: 'Policy 1' },
          { id: 'd1', content: 'Policy 2' },
        ],
      }),
    })
  );
  assert.equal(dupRes.status, 400);
  console.log('[API] Duplicate doc ID rejection -> HTTP 400 OK');

  // > 30 documents
  const tooManyDocs = Array.from({ length: 31 }, (_, i) => ({
    id: `D${i + 1}`,
    content: 'Notice content',
  }));
  const maxDocRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Is A eligible?', documents: tooManyDocs }),
    })
  );
  assert.equal(maxDocRes.status, 400);
  console.log('[API] Max 30 documents enforcement -> HTTP 400 OK');

  // > 20,000 char document content
  const longDocRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'Is A eligible?',
        documents: [{ id: 'D1', content: 'x'.repeat(LIMITS.MAX_DOC_CONTENT_CHARS + 1) }],
      }),
    })
  );
  assert.equal(longDocRes.status, 400);
  console.log('[API] Max 20,000 char content enforcement -> HTTP 400 OK');

  // > 1 MB request body (ASCII)
  const hugeBody = JSON.stringify({
    question: 'Is A eligible?',
    documents: [{ id: 'D1', content: 'y'.repeat(LIMITS.MAX_BODY_BYTES + 100) }],
  });
  const bigRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugeBody,
    })
  );
  assert.equal(bigRes.status, 413);

  // > 1 MB request body (multibyte UTF-8 where string.length < 1 MB but bytes > 1 MB)
  const utf8Body = JSON.stringify({
    question: 'Is A eligible?',
    documents: [{ id: 'D1', content: '₹'.repeat(400_000) }],
  });
  assert.ok(utf8Body.length < LIMITS.MAX_BODY_BYTES);
  assert.ok(new TextEncoder().encode(utf8Body).byteLength > LIMITS.MAX_BODY_BYTES);
  const utf8BigRes = await handleApiRequest(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: utf8Body,
    })
  );
  assert.equal(utf8BigRes.status, 413);
  console.log('[API] Max 1 MB payload limit (ASCII + multibyte UTF-8) -> HTTP 413 OK');

  // POST /api/investigate + GET + DELETE /api/investigations
  const invRes = await handleApiRequest(
    new Request(`${base}/api/investigate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CANONICAL_30_DOC_SCENARIO),
    })
  );
  assert.equal(invRes.status, 200);
  const listRes = await handleApiRequest(new Request(`${base}/api/investigations`));
  const listJson = (await listRes.json()) as { items: Array<{ id: string; documents?: unknown[] }> };
  assert.ok(listJson.items.length >= 1);
  assert.ok(Array.isArray(listJson.items[0].documents) && listJson.items[0].documents.length === 30);

  // Individual DELETE /api/investigations/:id + 404 for unknown ID
  const targetId = listJson.items[0].id;
  const delOneRes = await handleApiRequest(
    new Request(`${base}/api/investigations/${encodeURIComponent(targetId)}`, { method: 'DELETE' })
  );
  assert.equal(delOneRes.status, 200);
  const delMissingRes = await handleApiRequest(
    new Request(`${base}/api/investigations/nonexistent-id-check`, { method: 'DELETE' })
  );
  assert.equal(delMissingRes.status, 404);

  // Re-insert and verify bulk DELETE /api/investigations
  await handleApiRequest(
    new Request(`${base}/api/investigate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CANONICAL_30_DOC_SCENARIO),
    })
  );
  const delRes = await handleApiRequest(new Request(`${base}/api/investigations`, { method: 'DELETE' }));
  assert.equal(delRes.status, 200);
  const listAfter = (await (await handleApiRequest(new Request(`${base}/api/investigations`))).json()) as { items: unknown[] };
  assert.equal(listAfter.items.length, 0);
  console.log('[API] Investigations record/list/delete-one/404/clear -> OK');

  // POST /api/counterfactual
  const cfRes = await handleApiRequest(
    new Request(`${base}/api/counterfactual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: CANONICAL_30_DOC_SCENARIO.question,
        originalDocuments: CANONICAL_30_DOC_SCENARIO.documents,
        modifiedDocuments: CANONICAL_30_DOC_SCENARIO.documents.filter((d) => d.id !== 'D7'),
        evaluationDate: CANONICAL_30_DOC_SCENARIO.evaluationDate,
        changeLabel: 'Remove approved waiver D7',
      }),
    })
  );
  assert.equal(cfRes.status, 200);
  const cfJson = (await cfRes.json()) as { originalDecision: string; modifiedDecision: string; reversed: boolean };
  assert.equal(cfJson.originalDecision, 'eligible');
  assert.equal(cfJson.modifiedDecision, 'ineligible');
  assert.equal(cfJson.reversed, true);
  console.log('[API] POST /api/counterfactual reversal -> OK');

  // Unknown route
  const notFound = await handleApiRequest(new Request(`${base}/api/does-not-exist`));
  assert.equal(notFound.status, 404);

  // Check CORS preflight
  const optRes = await handleApiRequest(new Request(`${base}/api/context-war`, { method: 'OPTIONS' }));
  assert.equal(optRes.status, 204);
  console.log('[API] CORS preflight & 404 handling -> OK');

  // 5. Cloudflare Workers with Static Assets config & entry-point checks
  const { readFileSync, existsSync } = await import('node:fs');
  const headersCfg = readFileSync('public/_headers', 'utf8');
  assert.ok(headersCfg.includes('X-Content-Type-Options: nosniff'));
  assert.ok(headersCfg.includes('Referrer-Policy: strict-origin-when-cross-origin'));
  assert.ok(headersCfg.includes('Cache-Control: no-store'));

  const wranglerCfg = readFileSync('wrangler.toml', 'utf8');
  assert.ok(wranglerCfg.includes('name = "proofmatrix"'), 'wrangler.toml must target Worker name proofmatrix');
  assert.ok(wranglerCfg.includes('main = "worker/index.ts"'), 'wrangler.toml must specify Worker entry point');
  assert.ok(wranglerCfg.includes('[assets]'), 'wrangler.toml must declare [assets] block');
  assert.ok(wranglerCfg.includes('directory = "./dist"'), 'wrangler.toml must serve ./dist static assets');
  assert.ok(
    wranglerCfg.includes('not_found_handling = "single-page-application"'),
    'wrangler.toml must enable SPA fallback'
  );
  assert.ok(!wranglerCfg.includes('pages_build_output_dir'), 'wrangler.toml must not use Pages config');
  assert.ok(!existsSync('functions/api/[[path]].ts'), 'Legacy Pages Function should be removed');
  assert.ok(!existsSync('public/_redirects'), 'Legacy Pages _redirects should be removed for Workers SPA fallback');
  assert.ok(existsSync('public/favicon.svg'), 'public/favicon.svg must exist');

  // Verify Worker entry routing (API -> shared router, non-API -> ASSETS binding)
  const workerModule = await import('../worker/index.ts');
  const worker = workerModule.default;
  let assetCalls = 0;
  const mockEnv = {
    ASSETS: {
      async fetch(req: Request | string) {
        assetCalls++;
        const reqUrl = typeof req === 'string' ? req : req.url;
        return new Response(`ASSET:${new URL(reqUrl).pathname}`, { status: 200 });
      },
    },
  };
  const workerHealth = await worker.fetch(new Request(`${base}/api/health`), mockEnv);
  assert.equal(workerHealth.status, 200);
  assert.equal(assetCalls, 0, '/api/* must bypass ASSETS and hit Worker router');
  const workerCw = await worker.fetch(
    new Request(`${base}/api/context-war`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CANONICAL_30_DOC_SCENARIO),
    }),
    mockEnv
  );
  assert.equal(workerCw.status, 200);
  const workerCwJson = (await workerCw.json()) as Record<string, unknown>;
  assert.deepEqual(Object.keys(workerCwJson).sort(), ['decision', 'evidence']);
  const workerSpa = await worker.fetch(new Request(`${base}/investigations`), mockEnv);
  assert.equal(workerSpa.status, 200);
  assert.equal(await workerSpa.text(), 'ASSET:/investigations');
  assert.equal(assetCalls, 1, 'Non-API routes must delegate to ASSETS binding');
  console.log('[Worker] wrangler.toml, public/_headers, public/favicon.svg & worker/index.ts routing -> OK');

  console.log('\nALL TESTS PASSED SUCCESSFULLY.');
}

run().catch((err) => {
  console.error('\nTEST SUITE FAILED:', err);
  process.exit(1);
});
