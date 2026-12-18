import type { PlacementDocument, ReliabilityResponse, ReliabilityTrialResult } from './types.ts';
import { BENCHMARK_CASES } from './scenarios.ts';
import { evaluateContextWar } from './engine.ts';

const NOISE_POOL = [
  'Cafeteria Notice: Pasta and grill stations open from 12:30 PM daily.',
  'Shuttle Schedule: Campus loop bus leaves South Gate every 15 minutes.',
  'Library Bulletin: Quiet zone hours extend to 11:00 PM during finals.',
  'Hostel Menu Notice: Special breakfast menu available Sunday morning.',
  'WiFi Advisory: Routine router firmware update scheduled for 3:00 AM.',
  'Parking Update: Visitor slots reserved near Auditorium Annex.',
  'Sports Complex Notice: Badminton court 1 resurfacing completes Friday.',
  'Alumni Newsletter: Annual mentorship signups now open online.',
  'Holiday Circular: Administrative office closed for regional festival.',
  'Elevator Alert: Academic Block A east lift under scheduled servicing.',
];

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function relabelDocs(docs: PlacementDocument[], rng: () => number): PlacementDocument[] {
  const map = new Map<string, string>();
  const prefix = ['REF', 'DOC', 'REC', 'SRC', 'ARC'][Math.floor(rng() * 5)];
  const offset = 100 + Math.floor(rng() * 800);
  docs.forEach((d, idx) => {
    map.set(d.id, `${prefix}-${offset + idx}`);
  });

  // Sort longest ID first to avoid partial replacements like D1 inside D10
  const sortedOld = [...map.keys()].sort((a, b) => b.length - a.length);
  return docs.map((d) => {
    let content = d.content;
    for (const oldId of sortedOld) {
      const re = new RegExp(`\\b${oldId}\\b`, 'g');
      content = content.replace(re, map.get(oldId)!);
    }
    return {
      id: map.get(d.id)!,
      content,
    };
  });
}

function injectNoise(docs: PlacementDocument[], rng: () => number): PlacementDocument[] {
  const out = [...docs];
  const existingIds = new Set(out.map((d) => d.id.toLowerCase()));
  const room = Math.max(0, 30 - out.length);
  const toAdd = Math.min(room, 4 + Math.floor(rng() * 5));
  for (let i = 0; i < toAdd; i++) {
    let id = `NOISE-${Math.floor(rng() * 900 + 100)}`;
    while (existingIds.has(id.toLowerCase())) {
      id = `NOISE-${Math.floor(rng() * 9000 + 1000)}`;
    }
    existingIds.add(id.toLowerCase());
    out.push({
      id,
      content: NOISE_POOL[Math.floor(rng() * NOISE_POOL.length)],
    });
  }
  return out;
}

export function runReliabilitySuite(seed = 20260415, trialsRequested = 48): ReliabilityResponse {
  const safeSeed = Number.isFinite(seed) ? Math.floor(seed) : 20260415;
  const totalTrials = Math.max(8, Math.min(120, Math.floor(trialsRequested)));
  const rng = createMulberry32(safeSeed);

  const perturbations: Array<ReliabilityTrialResult['perturbation']> = [
    'order_shuffle',
    'id_relabel',
    'noise_injection',
    'combined_stress',
  ];

  const trials: ReliabilityTrialResult[] = [];
  const pMap = new Map<string, { total: number; passed: number }>();

  let passedCount = 0;
  let validEvidenceCount = 0;
  let invariantCount = 0;
  let totalDuration = 0;
  let maxEv = 0;

  for (let t = 0; t < totalTrials; t++) {
    const baseCase = BENCHMARK_CASES[t % BENCHMARK_CASES.length];
    const perturbation = perturbations[t % perturbations.length];

    let docs = baseCase.documents.map((d) => ({ ...d }));
    if (perturbation === 'order_shuffle') {
      docs = shuffle(docs, rng);
    } else if (perturbation === 'id_relabel') {
      docs = relabelDocs(docs, rng);
    } else if (perturbation === 'noise_injection') {
      docs = injectNoise(docs, rng);
    } else {
      docs = shuffle(injectNoise(relabelDocs(docs, rng), rng), rng);
    }

    const start = performance.now();
    const res = evaluateContextWar({
      question: baseCase.question,
      documents: docs,
      evaluationDate: baseCase.evaluationDate,
    });
    const durationMs = Math.max(0.05, Math.round((performance.now() - start) * 100) / 100);
    totalDuration += durationMs;

    const validIds = new Set(docs.map((d) => d.id));
    const uniqueEv = new Set(res.evidence);
    const evidenceValid =
      res.evidence.length <= 5 &&
      uniqueEv.size === res.evidence.length &&
      res.evidence.every((id) => validIds.has(id));

    const invariantDecision = res.decision === baseCase.expectedDecision;
    const passed = invariantDecision && evidenceValid;

    if (passed) passedCount++;
    if (evidenceValid) validEvidenceCount++;
    if (invariantDecision) invariantCount++;
    if (res.evidence.length > maxEv) maxEv = res.evidence.length;

    const bucket = pMap.get(perturbation) || { total: 0, passed: 0 };
    bucket.total++;
    if (passed) bucket.passed++;
    pMap.set(perturbation, bucket);

    trials.push({
      trial: t + 1,
      seed: safeSeed,
      caseId: baseCase.id,
      perturbation,
      expectedDecision: baseCase.expectedDecision,
      actualDecision: res.decision,
      invariantDecision,
      evidenceValid,
      evidenceCount: res.evidence.length,
      durationMs,
      passed,
    });
  }

  const pct = (n: number) => Math.round((n / totalTrials) * 1000) / 10;

  return {
    executedAt: new Date().toISOString(),
    seed: safeSeed,
    totalTrials,
    passedTrials: passedCount,
    failedTrials: totalTrials - passedCount,
    decisionAccuracy: pct(invariantCount),
    evidenceValidityRate: pct(validEvidenceCount),
    invarianceRate: pct(invariantCount),
    avgDurationMs: Math.round((totalDuration / totalTrials) * 100) / 100,
    maxEvidenceObserved: maxEv,
    perturbationSummary: Array.from(pMap.entries()).map(([perturbation, b]) => ({
      perturbation,
      total: b.total,
      passed: b.passed,
      rate: Math.round((b.passed / b.total) * 1000) / 10,
    })),
    trials,
  };
}
