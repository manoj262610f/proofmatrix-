import { evaluateContextWar, runInvestigation } from './engine.ts';
import { getAiStatus, runAiDocumentAnalysis } from './ai.ts';
import { BENCHMARK_CASES } from './scenarios.ts';
import { getAdversarialCases, runTestSuite } from './adversarial.ts';
import { runReliabilitySuite } from './reliability.ts';
import {
  clearInvestigations,
  deleteInvestigationById,
  getInvestigations,
  recordInvestigation,
} from './store.ts';
import { LIMITS, validateContextWarPayload } from './validation.ts';
import type {
  AiAnalyzeResponse,
  CounterfactualResponse,
  DecisionValue,
  HealthResponse,
  PlacementDocument,
  RuntimeEnv,
} from './types.ts';

export const APP_VERSION = '2.0.0';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...CORS_HEADERS,
    },
  });
}

function errorResponse(error: string, code: string, status: number): Response {
  return jsonResponse({ error, code }, status);
}

async function readJsonBody(request: Request): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const parsedLen = parseInt(contentLength, 10);
    if (Number.isFinite(parsedLen) && parsedLen > LIMITS.MAX_BODY_BYTES) {
      return {
        ok: false,
        response: errorResponse('Request body exceeds maximum allowed size of 1 MB.', 'PAYLOAD_TOO_LARGE', 413),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: errorResponse('Unable to read request body.', 'READ_ERROR', 400),
    };
  }

  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > LIMITS.MAX_BODY_BYTES) {
    return {
      ok: false,
      response: errorResponse('Request body exceeds maximum allowed size of 1 MB.', 'PAYLOAD_TOO_LARGE', 413),
    };
  }

  if (!rawText.trim()) {
    return {
      ok: false,
      response: errorResponse('Request body cannot be empty JSON.', 'EMPTY_BODY', 400),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: errorResponse('Malformed JSON in request body.', 'MALFORMED_JSON', 400),
    };
  }
}

export async function handleApiRequest(request: Request, env?: RuntimeEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  // GET /api/health
  if (path === '/api/health' && method === 'GET') {
    const aiStatus = getAiStatus(env);
    const body: HealthResponse = {
      status: 'ok',
      service: 'PROOFMATRIX AI',
      version: APP_VERSION,
      aiConfigured: aiStatus.configured,
      aiModel: aiStatus.model,
    };
    return jsonResponse(body);
  }

  // GET /api/ai/status — Honest server-side AI configuration status (never exposes secrets)
  if (path === '/api/ai/status' && method === 'GET') {
    return jsonResponse(getAiStatus(env));
  }

  // POST /api/ai/analyze — Authoritative deterministic decision + advisory Gemini intelligence
  if (path === '/api/ai/analyze' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const validated = validateContextWarPayload(parsed.data);
    if (!validated.ok) return errorResponse(validated.error, validated.code, validated.status);

    // Step 1: Deterministic engine ALWAYS runs independently as the decision authority
    const deterministicInvestigation = runInvestigation(validated.data);

    // Step 2: Advisory Gemini analysis (graceful honest response if unconfigured or erroring)
    const aiRes = await runAiDocumentAnalysis(
      validated.data.question,
      validated.data.documents,
      deterministicInvestigation,
      env
    );

    if (!aiRes.ok) {
      const response: AiAnalyzeResponse = {
        configured: aiRes.configured,
        available: false,
        provider: 'gemini',
        model: null,
        deterministicDecision: deterministicInvestigation.decision,
        deterministicEvidence: deterministicInvestigation.evidence,
        deterministicExplanation: deterministicInvestigation.explanation,
        deterministicInvestigation,
        error: aiRes.error,
        code: aiRes.code,
      };
      return jsonResponse(response, aiRes.status);
    }

    const response: AiAnalyzeResponse = {
      configured: true,
      available: true,
      provider: 'gemini',
      model: aiRes.model,
      generatedAt: aiRes.generatedAt,
      deterministicDecision: deterministicInvestigation.decision,
      deterministicEvidence: deterministicInvestigation.evidence,
      deterministicExplanation: deterministicInvestigation.explanation,
      deterministicInvestigation,
      aiAnalysis: aiRes.analysis,
    };
    return jsonResponse(response);
  }

  // POST /api/context-war — EXACT 2-FIELD HACKATHON CONTRACT
  if (path === '/api/context-war' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const validated = validateContextWarPayload(parsed.data);
    if (!validated.ok) return errorResponse(validated.error, validated.code, validated.status);

    const result = evaluateContextWar(validated.data);
    return jsonResponse({
      decision: result.decision,
      evidence: result.evidence,
    });
  }

  // POST /api/investigate — Rich explanation + history recording
  if (path === '/api/investigate' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const validated = validateContextWarPayload(parsed.data);
    if (!validated.ok) return errorResponse(validated.error, validated.code, validated.status);

    const rawSource = (parsed.data as Record<string, unknown>)?.source;
    const source = rawSource === 'benchmark' || rawSource === 'counterfactual' ? rawSource : 'manual';

    const investigation = runInvestigation(validated.data);
    recordInvestigation(investigation, source, {
      evaluationDate: validated.data.evaluationDate,
      documents: validated.data.documents,
    });
    return jsonResponse(investigation);
  }

  // GET /api/investigations
  if (path === '/api/investigations' && method === 'GET') {
    return jsonResponse({
      persistence: 'ephemeral_memory',
      note: 'Server-side investigation history is stored in ephemeral memory and clears on server restart or isolate recycle. Browser localStorage keeps a local cache on this device only.',
      items: getInvestigations(),
    });
  }

  // DELETE /api/investigations
  if (path === '/api/investigations' && method === 'DELETE') {
    const cleared = clearInvestigations();
    return jsonResponse({ cleared, items: [] });
  }

  // DELETE /api/investigations/:id
  if (path.startsWith('/api/investigations/') && method === 'DELETE') {
    const id = decodeURIComponent(path.slice('/api/investigations/'.length)).trim();
    if (!id) return errorResponse('Investigation ID is required.', 'INVALID_ID', 400);
    const deleted = deleteInvestigationById(id);
    if (!deleted) return errorResponse(`Investigation "${id}" not found.`, 'NOT_FOUND', 404);
    return jsonResponse({ deleted: true, id, items: getInvestigations() });
  }

  // GET /api/tests/cases
  if (path === '/api/tests/cases' && method === 'GET') {
    return jsonResponse({
      total: BENCHMARK_CASES.length,
      cases: BENCHMARK_CASES,
    });
  }

  // POST /api/tests/run
  if (path === '/api/tests/run' && method === 'POST') {
    const suite = runTestSuite('Canonical Benchmark Suite', BENCHMARK_CASES);
    return jsonResponse(suite);
  }

  // POST /api/tests/custom
  if (path === '/api/tests/custom' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data as Record<string, unknown>;
    const validated = validateContextWarPayload(body);
    if (!validated.ok) return errorResponse(validated.error, validated.code, validated.status);

    const expected = body.expectedDecision;
    const validDecisions: DecisionValue[] = ['eligible', 'ineligible', 'insufficient_info'];
    const expectedDecision: DecisionValue | undefined =
      typeof expected === 'string' && validDecisions.includes(expected as DecisionValue)
        ? (expected as DecisionValue)
        : undefined;

    const start = performance.now();
    const investigation = runInvestigation(validated.data);
    const durationMs = Math.max(0.05, Math.round((performance.now() - start) * 100) / 100);
    const validIds = new Set(validated.data.documents.map((d) => d.id));
    const uniqueEv = new Set(investigation.evidence);
    const contractPassed =
      investigation.evidence.length <= LIMITS.MAX_EVIDENCE_IDS &&
      uniqueEv.size === investigation.evidence.length &&
      investigation.evidence.every((id) => validIds.has(id));

    const passed = expectedDecision ? investigation.decision === expectedDecision && contractPassed : contractPassed;

    return jsonResponse({
      id: `custom-${Date.now().toString(36)}`,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : 'Custom Test Case',
      expectedDecision: expectedDecision ?? null,
      actualDecision: investigation.decision,
      actualEvidence: investigation.evidence,
      decisionPassed: expectedDecision ? investigation.decision === expectedDecision : true,
      contractPassed,
      passed,
      durationMs,
      explanation: investigation.explanation,
      contractResponse: investigation.contractResponse,
    });
  }

  // POST /api/counterfactual
  if (path === '/api/counterfactual' && method === 'POST') {
    const parsed = await readJsonBody(request);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data as Record<string, unknown>;
    const origValidated = validateContextWarPayload({
      question: body.question,
      documents: body.originalDocuments,
      evaluationDate: body.evaluationDate,
    });
    if (!origValidated.ok) return errorResponse(`Original scenario error: ${origValidated.error}`, origValidated.code, origValidated.status);

    const modValidated = validateContextWarPayload({
      question: typeof body.modifiedQuestion === 'string' && body.modifiedQuestion.trim() ? body.modifiedQuestion : body.question,
      documents: body.modifiedDocuments,
      evaluationDate: body.evaluationDate,
    });
    if (!modValidated.ok) return errorResponse(`Modified scenario error: ${modValidated.error}`, modValidated.code, modValidated.status);

    const originalInvestigation = runInvestigation(origValidated.data);
    const modifiedInvestigation = runInvestigation(modValidated.data);

    const origSet = new Set(originalInvestigation.evidence);
    const modSet = new Set(modifiedInvestigation.evidence);
    const addedEvidence = modifiedInvestigation.evidence.filter((id) => !origSet.has(id));
    const removedEvidence = originalInvestigation.evidence.filter((id) => !modSet.has(id));

    const origDocs = new Map<string, string>(origValidated.data.documents.map((d: PlacementDocument) => [d.id, d.content]));
    const modDocs = new Map<string, string>(modValidated.data.documents.map((d: PlacementDocument) => [d.id, d.content]));
    const allIds = new Set([...origDocs.keys(), ...modDocs.keys()]);
    const changedDocumentIds = Array.from(allIds).filter((id) => origDocs.get(id) !== modDocs.get(id));

    const reversed = originalInvestigation.decision !== modifiedInvestigation.decision;
    const changeLabel =
      typeof body.changeLabel === 'string' && body.changeLabel.trim()
        ? body.changeLabel.trim()
        : changedDocumentIds.length > 0
        ? `Modified ${changedDocumentIds.join(', ')}`
        : 'Counterfactual modification';

    const explanation = reversed
      ? `Decision reversed from ${originalInvestigation.decision} to ${modifiedInvestigation.decision} after "${changeLabel}". ${modifiedInvestigation.explanation}`
      : `Decision remained ${modifiedInvestigation.decision} after "${changeLabel}". ${
          addedEvidence.length || removedEvidence.length
            ? `Supporting evidence shifted (added: [${addedEvidence.join(', ') || 'none'}], removed: [${removedEvidence.join(', ') || 'none'}]).`
            : 'Supporting evidence set remained identical.'
        }`;

    const response: CounterfactualResponse = {
      changeLabel,
      originalDecision: originalInvestigation.decision,
      modifiedDecision: modifiedInvestigation.decision,
      originalEvidence: originalInvestigation.evidence,
      modifiedEvidence: modifiedInvestigation.evidence,
      reversed,
      addedEvidence,
      removedEvidence,
      changedDocumentIds,
      explanation,
      originalInvestigation,
      modifiedInvestigation,
    };
    return jsonResponse(response);
  }

  // POST /api/tests/adversarial/run
  if (path === '/api/tests/adversarial/run' && method === 'POST') {
    const cases = getAdversarialCases();
    const suite = runTestSuite(`Adversarial Intelligence Lab (${cases.length} Cases)`, cases);
    return jsonResponse(suite);
  }

  // POST /api/tests/reliability/run
  if (path === '/api/tests/reliability/run' && method === 'POST') {
    let seed = 20260415;
    let trials = 48;
    const rawText = await request.text().catch(() => '');
    if (rawText.trim()) {
      try {
        const body = JSON.parse(rawText) as Record<string, unknown>;
        if (typeof body.seed === 'number' && Number.isFinite(body.seed)) seed = body.seed;
        if (typeof body.trials === 'number' && Number.isFinite(body.trials)) trials = body.trials;
      } catch {
        return errorResponse('Malformed JSON in reliability request body.', 'MALFORMED_JSON', 400);
      }
    }
    const result = runReliabilitySuite(seed, trials);
    return jsonResponse(result);
  }

  return errorResponse(`API route not found: ${method} ${path}`, 'NOT_FOUND', 404);
}
