import type { InvestigationHistoryEntry, InvestigationResult, PlacementDocument } from './types.ts';

const MAX_HISTORY_ENTRIES = 100;
const MAX_SNAPSHOT_ENTRIES = 30;

/**
 * Ephemeral in-memory history store compatible with both Cloudflare Pages Functions
 * isolates and local Express preview server. Clears on cold start or DELETE.
 */
const history: InvestigationHistoryEntry[] = [];

export function recordInvestigation(
  result: InvestigationResult,
  source: InvestigationHistoryEntry['source'] = 'manual',
  snapshot?: { evaluationDate?: string; documents?: PlacementDocument[] }
): InvestigationHistoryEntry {
  const entry: InvestigationHistoryEntry = {
    id: result.id,
    timestamp: result.timestamp,
    question: result.question,
    documentCount: result.minimizationStats.totalDocuments,
    decision: result.decision,
    evidence: result.evidence,
    durationMs: result.minimizationStats.durationMs,
    source,
    targetStudent: result.targetStudent,
    targetDrive: result.targetDrive,
    explanation: result.explanation,
    evaluationDate: snapshot?.evaluationDate || result.evaluationDate,
    documents: snapshot?.documents
      ? snapshot.documents.map((d) => ({ id: d.id, content: d.content }))
      : undefined,
  };
  history.unshift(entry);
  // Drop bulky document snapshots from older entries to stay lean in edge isolates
  if (history.length > MAX_SNAPSHOT_ENTRIES) {
    for (let i = MAX_SNAPSHOT_ENTRIES; i < history.length; i++) {
      if (history[i].documents) {
        history[i] = { ...history[i], documents: undefined };
      }
    }
  }
  if (history.length > MAX_HISTORY_ENTRIES) {
    history.length = MAX_HISTORY_ENTRIES;
  }
  return entry;
}

export function getInvestigations(): InvestigationHistoryEntry[] {
  return [...history];
}

export function deleteInvestigationById(id: string): boolean {
  const idx = history.findIndex((entry) => entry.id === id);
  if (idx === -1) return false;
  history.splice(idx, 1);
  return true;
}

export function clearInvestigations(): number {
  const count = history.length;
  history.length = 0;
  return count;
}
