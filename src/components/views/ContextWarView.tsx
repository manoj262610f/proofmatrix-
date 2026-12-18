import { useRef, useState } from 'react';
import {
  Play,
  Plus,
  Trash2,
  Check,
  Copy,
  FileText,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Upload,
  Download,
  X,
  Search,
  Sparkles,
  History,
  CheckCircle2,
} from 'lucide-react';
import type {
  BenchmarkCase,
  ContextWarResponse,
  DecisionValue,
  InvestigationHistoryEntry,
  InvestigationResult,
  PlacementDocument,
} from '../../../shared/types.ts';
import { api } from '../../lib/api.ts';
import { DecisionTag, formatAuthorityLabel, authorityTextClass } from '../ui/DecisionBadge.tsx';
import type { ViewId } from '../Layout.tsx';

interface ContextWarViewProps {
  question: string;
  documents: PlacementDocument[];
  evaluationDate: string;
  benchmarks: BenchmarkCase[];
  latestResult: InvestigationResult | null;
  history: InvestigationHistoryEntry[];
  onChangeQuestion: (q: string) => void;
  onChangeDocuments: (docs: PlacementDocument[]) => void;
  onChangeEvaluationDate: (date: string) => void;
  onLoadPreset: (preset: BenchmarkCase) => void;
  onResetWorkspace: () => void;
  onInvestigationComplete: (result: InvestigationResult, source: 'manual' | 'benchmark') => void;
  onOpenHistoryEntry: (entry: InvestigationHistoryEntry) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
  onNavigate: (view: ViewId) => void;
}

export function ContextWarView({
  question,
  documents,
  evaluationDate,
  benchmarks,
  latestResult,
  history,
  onChangeQuestion,
  onChangeDocuments,
  onChangeEvaluationDate,
  onLoadPreset,
  onResetWorkspace,
  onInvestigationComplete,
  onOpenHistoryEntry,
  onDeleteHistoryEntry,
  onClearHistory,
  onNavigate,
}: ContextWarViewProps) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationStatus, setValidationStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [strictContractCheck, setStrictContractCheck] = useState<{
    response: ContextWarResponse;
    keys: string[];
    valid: boolean;
  } | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [docFilter, setDocFilter] = useState<'all' | 'evidence'>('all');
  const [activeTab, setActiveTab] = useState<'workspace' | 'history'>('workspace');
  const [loadedFixtureId, setLoadedFixtureId] = useState<string | null>(null);

  // Import modal state
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // History search & filter state
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyDecisionFilter, setHistoryDecisionFilter] = useState<'all' | DecisionValue>('all');

  const evidenceSet = new Set(latestResult?.evidence ?? []);

  const addDocument = () => {
    if (documents.length >= 30) return;
    let nextNum = documents.length + 1;
    const existing = new Set(documents.map((d) => d.id.trim().toLowerCase()));
    while (existing.has(`d${nextNum}`)) nextNum++;
    onChangeDocuments([...documents, { id: `D${nextNum}`, content: '' }]);
    setValidationStatus(null);
  };

  const updateDoc = (index: number, patch: Partial<PlacementDocument>) => {
    onChangeDocuments(documents.map((d, i) => (i === index ? { ...d, ...patch } : d)));
    setValidationStatus(null);
  };

  const removeDoc = (index: number) => {
    onChangeDocuments(documents.filter((_, i) => i !== index));
    setValidationStatus(null);
  };

  const validateRecordsLocally = (): boolean => {
    setError(null);
    if (!question.trim()) {
      setValidationStatus({ ok: false, message: 'Eligibility question is required.' });
      return false;
    }
    if (question.length > 2000) {
      setValidationStatus({ ok: false, message: 'Question exceeds 2,000 characters.' });
      return false;
    }
    if (documents.length === 0) {
      setValidationStatus({ ok: false, message: 'Add at least 1 placement document before running an investigation.' });
      return false;
    }
    if (documents.length > 30) {
      setValidationStatus({ ok: false, message: `Too many documents (${documents.length}). Maximum allowed is 30.` });
      return false;
    }
    const seen = new Set<string>();
    for (let i = 0; i < documents.length; i++) {
      const doc = documents[i];
      const id = doc.id.trim();
      if (!id) {
        setValidationStatus({ ok: false, message: `Document #${i + 1} is missing a unique ID.` });
        return false;
      }
      const key = id.toLowerCase();
      if (seen.has(key)) {
        setValidationStatus({ ok: false, message: `Duplicate document ID "${id}" detected.` });
        return false;
      }
      seen.add(key);
      if (!doc.content.trim()) {
        setValidationStatus({ ok: false, message: `Document "${id}" has empty content.` });
        return false;
      }
      if (doc.content.length > 20000) {
        setValidationStatus({ ok: false, message: `Document "${id}" exceeds the 20,000 character limit.` });
        return false;
      }
    }
    const payloadBytes = new TextEncoder().encode(JSON.stringify({ question, documents, evaluationDate })).byteLength;
    if (payloadBytes > 1048576) {
      setValidationStatus({ ok: false, message: 'Combined request payload exceeds 1 MB.' });
      return false;
    }
    setValidationStatus({
      ok: true,
      message: `Validated ${documents.length} unique record(s) (${(payloadBytes / 1024).toFixed(1)} KB). Ready to investigate.`,
    });
    return true;
  };

  const runAnalysis = async () => {
    if (!validateRecordsLocally()) return;
    setError(null);
    setStrictContractCheck(null);
    setRunning(true);
    try {
      const source = loadedFixtureId ? 'benchmark' : 'manual';
      const result = await api.investigate({
        question,
        documents,
        evaluationDate: evaluationDate || undefined,
        source,
      });
      onInvestigationComplete(result, source);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Investigation failed.');
    } finally {
      setRunning(false);
    }
  };

  const verifyStrictContract = async () => {
    if (!validateRecordsLocally()) return;
    setError(null);
    setRunning(true);
    try {
      const res = await api.contextWar({
        question,
        documents,
        evaluationDate: evaluationDate || undefined,
      });
      const keys = Object.keys(res);
      const valid =
        keys.length === 2 &&
        keys.includes('decision') &&
        keys.includes('evidence') &&
        Array.isArray(res.evidence) &&
        res.evidence.length <= 5;
      setStrictContractCheck({ response: res, keys, valid });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Contract verification failed.');
    } finally {
      setRunning(false);
    }
  };

  const copyContractJson = () => {
    const target = strictContractCheck?.response ?? latestResult?.contractResponse;
    if (!target) return;
    navigator.clipboard?.writeText(JSON.stringify(target, null, 2)).catch(() => {});
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportJsonReport = () => {
    if (!latestResult) return;
    const report = {
      exportedAt: new Date().toISOString(),
      service: 'PROOFMATRIX AI',
      question: latestResult.question,
      evaluationDate: latestResult.evaluationDate,
      contractResponse: strictContractCheck?.response ?? latestResult.contractResponse,
      decision: latestResult.decision,
      evidence: latestResult.evidence,
      explanation: latestResult.explanation,
      minimizationStats: latestResult.minimizationStats,
      criteriaEvaluations: latestResult.criteriaEvaluations,
      conflicts: latestResult.conflicts,
      citedDocuments: documents.filter((d) => evidenceSet.has(d.id)),
    };
    triggerDownload(
      `proofmatrix-investigation-${latestResult.id}.json`,
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const exportMarkdownReport = () => {
    if (!latestResult) return;
    const contract = strictContractCheck?.response ?? latestResult.contractResponse;
    const citedDocs = documents.filter((d) => evidenceSet.has(d.id));
    const lines = [
      '# PROOFMATRIX AI — Investigation Report',
      '',
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Reference Date:** ${latestResult.evaluationDate}`,
      `- **Question:** ${latestResult.question}`,
      `- **Decision:** \`${latestResult.decision}\``,
      `- **Minimal Evidence Set:** ${latestResult.evidence.length > 0 ? latestResult.evidence.map((id) => `\`${id}\``).join(', ') : 'none'}`,
      `- **Evidence Reduction:** ${latestResult.minimizationStats.evidenceCount} / ${latestResult.minimizationStats.totalDocuments} docs (${latestResult.minimizationStats.reductionPercent}%) in ${latestResult.minimizationStats.durationMs.toFixed(2)}ms`,
      '',
      '## Strict Public API Contract (`POST /api/context-war`)',
      '',
      '```json',
      JSON.stringify(contract, null, 2),
      '```',
      '',
      '## Deterministic Explanation',
      '',
      latestResult.explanation,
      '',
      '## Criterion Evaluation Trace',
      '',
      '| Criterion | Required | Actual | Outcome | Sources |',
      '| --- | --- | --- | --- | --- |',
      ...latestResult.criteriaEvaluations.map(
        (ev) =>
          `| ${ev.label} | ${ev.requiredDisplay} | ${ev.actualDisplay} | ${ev.status.replace('_', ' ')} | ${[...ev.policyDocIds, ...ev.factDocIds, ...ev.waiverDocIds].join(', ') || '—'} |`
      ),
      '',
      '## Cited Evidence Documents',
      '',
      ...citedDocs.flatMap((d) => [`### ${d.id}`, '', d.content, '']),
    ];
    triggerDownload(
      `proofmatrix-investigation-${latestResult.id}.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
  };

  const applyJsonImport = (raw: string) => {
    setImportError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setImportError('Invalid JSON syntax. Please paste valid JSON.');
      return;
    }

    let nextQuestion: string | undefined;
    let nextDate: string | undefined;
    let rawDocs: unknown;

    if (Array.isArray(parsed)) {
      rawDocs = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.question === 'string' && obj.question.trim()) nextQuestion = obj.question.trim();
      if (typeof obj.evaluationDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.evaluationDate.trim())) {
        nextDate = obj.evaluationDate.trim();
      }
      rawDocs = obj.documents;
    } else {
      setImportError('Expected a JSON object with a "documents" array, or an array of { id, content } items.');
      return;
    }

    if (!Array.isArray(rawDocs) || rawDocs.length === 0) {
      setImportError('Imported JSON must include at least 1 document in "documents".');
      return;
    }
    if (rawDocs.length > 30) {
      setImportError(`Too many documents (${rawDocs.length}). Maximum allowed is 30.`);
      return;
    }

    const seen = new Set<string>();
    const validatedDocs: PlacementDocument[] = [];
    for (let i = 0; i < rawDocs.length; i++) {
      const item = rawDocs[i] as Record<string, unknown>;
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        setImportError(`Document at index ${i} must be an object with "id" and "content".`);
        return;
      }
      if (typeof item.id !== 'string' || !item.id.trim()) {
        setImportError(`Document at index ${i} is missing a non-empty string "id".`);
        return;
      }
      if (typeof item.content !== 'string') {
        setImportError(`Document "${item.id}" must have string "content".`);
        return;
      }
      if (item.content.length > 20000) {
        setImportError(`Document "${item.id}" exceeds the 20,000 character limit.`);
        return;
      }
      const trimmedId = item.id.trim();
      const key = trimmedId.toLowerCase();
      if (seen.has(key)) {
        setImportError(`Duplicate document ID "${trimmedId}" detected.`);
        return;
      }
      seen.add(key);
      validatedDocs.push({ id: trimmedId, content: item.content });
    }

    if (nextQuestion) onChangeQuestion(nextQuestion);
    if (nextDate) onChangeEvaluationDate(nextDate);
    onChangeDocuments(validatedDocs);
    setLoadedFixtureId(null);
    setStrictContractCheck(null);
    setValidationStatus(null);
    setError(null);
    setImportOpen(false);
    setImportText('');
  };

  const handleFileImport = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setImportError('File exceeds maximum allowed size of 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportText(text);
      applyJsonImport(text);
    };
    reader.onerror = () => setImportError('Unable to read the selected JSON file.');
    reader.readAsText(file);
  };

  const visibleDocs = documents
    .map((doc, idx) => ({ doc, idx }))
    .filter(({ doc }) => (docFilter === 'evidence' ? evidenceSet.has(doc.id) : true));

  const filteredHistory = history.filter((entry) => {
    if (historyDecisionFilter !== 'all' && entry.decision !== historyDecisionFilter) return false;
    if (historyQuery.trim()) {
      const q = historyQuery.toLowerCase();
      return (
        entry.question.toLowerCase().includes(q) ||
        entry.evidence.join(' ').toLowerCase().includes(q) ||
        entry.explanation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Investigations
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Run real deterministic Context War investigations against up to 30 documents and retrieve the smallest sufficient evidence set (≤ 5 IDs).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
            <button
              type="button"
              onClick={() => setActiveTab('workspace')}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                activeTab === 'workspace'
                  ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({history.length})</span>
            </button>
          </div>

          {activeTab === 'workspace' && (
            <>
              <select
                aria-label="Load test fixture (separate from real records)"
                value=""
                onChange={(e) => {
                  const found = benchmarks.find((b) => b.id === e.target.value);
                  if (found) {
                    onLoadPreset(found);
                    setLoadedFixtureId(found.id);
                    setStrictContractCheck(null);
                    setValidationStatus(null);
                    setError(null);
                  }
                }}
                className="text-xs px-3 py-2 rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="" disabled>
                  Load test fixture...
                </option>
                {benchmarks.map((b) => (
                  <option key={b.id} value={b.id}>
                    [Fixture] {b.id}: {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={verifyStrictContract}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verify /api/context-war</span>
              </button>
              <button
                type="button"
                onClick={runAnalysis}
                disabled={running}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{running ? 'Analyzing...' : 'Run Investigation'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === 'history' ? (
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Search question or evidence..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
                />
              </div>
              <select
                aria-label="Filter history by decision"
                value={historyDecisionFilter}
                onChange={(e) => setHistoryDecisionFilter(e.target.value as 'all' | DecisionValue)}
                className="px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-800 dark:text-slate-200"
              >
                <option value="all">All decisions</option>
                <option value="eligible">eligible</option>
                <option value="ineligible">ineligible</option>
                <option value="insufficient_info">insufficient_info</option>
              </select>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>Ephemeral server memory + local browser cache</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-[#24324A] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {history.length === 0 ? 'No investigations yet.' : 'No investigations match the current filter.'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed investigations appear here with timestamps, verdicts, evidence citations, and replay snapshots.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E2D45]">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Question &amp; Origin</th>
                    <th className="text-left font-medium px-3 py-2.5">Decision</th>
                    <th className="text-left font-medium px-3 py-2.5">Evidence</th>
                    <th className="text-left font-medium px-3 py-2.5">Timestamp</th>
                    <th className="text-right font-medium px-5 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                  {filteredHistory.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-[#162033]/50">
                      <td className="px-5 py-3 max-w-sm">
                        <div className="text-slate-900 dark:text-slate-100 font-medium truncate">
                          {entry.question}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {entry.source === 'benchmark' ? 'Test fixture run' : 'User investigation'} · {entry.documentCount} docs · {entry.durationMs.toFixed(2)}ms
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <DecisionTag decision={entry.decision} size="sm" />
                      </td>
                      <td className="px-3 py-3 font-mono text-blue-700 dark:text-cyan-300 whitespace-nowrap">
                        [{entry.evidence.join(', ')}]
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenHistoryEntry(entry);
                            setLoadedFixtureId(entry.source === 'benchmark' ? 'fixture' : null);
                            setActiveTab('workspace');
                          }}
                          className="text-blue-600 dark:text-cyan-400 font-medium hover:underline cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistoryEntry(entry.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          aria-label={`Delete ${entry.id}`}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <>
          {loadedFixtureId && (
            <div className="rounded-md border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                Test fixture loaded (<span className="font-mono font-semibold">{loadedFixtureId}</span>). Runs are tagged separately from real user investigations.
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  setLoadedFixtureId(null);
                  setValidationStatus(null);
                  setStrictContractCheck(null);
                }}
                className="font-medium underline cursor-pointer"
              >
                Clear to empty investigation
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {validationStatus && (
            <div
              className={`rounded-md border px-4 py-2.5 text-xs flex items-center gap-2 ${
                validationStatus.ok
                  ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {validationStatus.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{validationStatus.message}</span>
            </div>
          )}

          {/* Verdict Summary Panel */}
          {latestResult && (
            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-5">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <DecisionTag decision={latestResult.decision} size="lg" />
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {latestResult.minimizationStats.evidenceCount} / {latestResult.minimizationStats.totalDocuments} docs cited ({latestResult.minimizationStats.reductionPercent}% reduction) · {latestResult.minimizationStats.durationMs.toFixed(2)}ms
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {latestResult.explanation}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Minimum Sufficient Evidence:</span>
                    {latestResult.evidence.length > 0 ? (
                      latestResult.evidence.map((id) => (
                        <span
                          key={id}
                          className="font-mono font-semibold text-blue-700 dark:text-cyan-300 bg-blue-50 dark:bg-cyan-500/10 px-2 py-0.5 rounded border border-blue-200 dark:border-cyan-500/30"
                        >
                          {id}
                        </span>
                      ))
                    ) : (
                      <span className="font-mono text-slate-500">[] (none)</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={exportJsonReport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportMarkdownReport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export MD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('ai-analysis')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-blue-200 dark:border-cyan-500/30 bg-blue-50 dark:bg-cyan-500/10 text-blue-700 dark:text-cyan-300 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Analysis</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('evidence-intelligence')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
                  >
                    <span>Evidence</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-slate-200 dark:border-[#1E2D45]">
                <div className="lg:col-span-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      Canonical API Response (exact 2 keys)
                    </span>
                    <button
                      type="button"
                      onClick={copyContractJson}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedJson ? 'Copied' : 'Copy JSON'}</span>
                    </button>
                  </div>
                  <pre className="rounded-md bg-slate-950 text-cyan-300 font-mono text-xs p-3.5 overflow-x-auto border border-slate-800">
                    {JSON.stringify(strictContractCheck?.response ?? latestResult.contractResponse, null, 2)}
                  </pre>
                  {strictContractCheck && (
                    <div
                      className={`text-xs font-medium ${
                        strictContractCheck.valid
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      Live POST /api/context-war check: {strictContractCheck.valid ? 'PASS' : 'FAIL'} · Keys: [
                      {strictContractCheck.keys.join(', ')}]
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 space-y-2">
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Criterion Evaluation Trace (Deterministic Engine)
                  </div>
                  {latestResult.criteriaEvaluations.length === 0 ? (
                    <div className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      {latestResult.reasoningSteps.join(' ')}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-[#1E2D45]">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="text-left font-medium px-3 py-2">Criterion</th>
                            <th className="text-left font-medium px-3 py-2">Required</th>
                            <th className="text-left font-medium px-3 py-2">Actual</th>
                            <th className="text-left font-medium px-3 py-2">Outcome</th>
                            <th className="text-left font-medium px-3 py-2">Sources</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                          {latestResult.criteriaEvaluations.map((ev) => (
                            <tr key={ev.criterion}>
                              <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">{ev.label}</td>
                              <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">
                                {ev.requiredDisplay}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-900 dark:text-slate-100">
                                {ev.actualDisplay}
                              </td>
                              <td className="px-3 py-2">
                                <span
                                  className={`font-medium ${
                                    ev.status === 'pass'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : ev.status === 'waived'
                                      ? 'text-cyan-700 dark:text-cyan-400'
                                      : ev.status === 'fail'
                                      ? 'text-rose-700 dark:text-rose-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  {ev.status.replace('_', ' ')}
                                </span>
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">
                                {[...ev.policyDocIds, ...ev.factDocIds, ...ev.waiverDocIds].join(', ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Question & Evaluation Date */}
          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-9 space-y-1.5">
              <label htmlFor="cw-question" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Eligibility Question
              </label>
              <input
                id="cw-question"
                type="text"
                value={question}
                onChange={(e) => {
                  onChangeQuestion(e.target.value);
                  setValidationStatus(null);
                }}
                placeholder="Example: Is Aarav Mehta (STU-104) eligible for the Vertex Cloud drive as of 2026-04-15?"
                className="w-full px-3.5 py-2.5 text-sm rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <div className="md:col-span-3 space-y-1.5">
              <label htmlFor="cw-date" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Reference Date (ISO)
              </label>
              <input
                id="cw-date"
                type="date"
                value={evaluationDate}
                onChange={(e) => onChangeEvaluationDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </section>

          {/* Documents Editor */}
          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Placement Records
                </h3>
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {documents.length} / 30 records
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {latestResult && (
                  <div className="flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                    <button
                      type="button"
                      onClick={() => setDocFilter('all')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        docFilter === 'all'
                          ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      All ({documents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocFilter('evidence')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        docFilter === 'evidence'
                          ? 'bg-white dark:bg-[#0F172A] text-blue-700 dark:text-cyan-300'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Cited ({latestResult.evidence.length})
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={validateRecordsLocally}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2D45] whitespace-nowrap cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Validate</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    setImportOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2D45] whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import JSON</span>
                </button>
                <button
                  type="button"
                  onClick={addDocument}
                  disabled={documents.length >= 30}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2D45] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Record</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-[#1E2D45] max-h-[600px] overflow-y-auto">
              {visibleDocs.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {documents.length === 0
                      ? 'No placement records added yet.'
                      : 'No records match the current filter.'}
                  </p>
                  {documents.length === 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Click <span className="font-medium">Add Record</span> to paste a policy, correction, waiver, or student record, or import a structured JSON bundle. You can also load a clearly marked test fixture above.
                    </p>
                  )}
                </div>
              ) : (
                visibleDocs.map(({ doc, idx }) => {
                  const isCited = evidenceSet.has(doc.id);
                  const parsed = latestResult?.parsedDocuments.find((p) => p.id === doc.id);
                  return (
                    <div
                      key={`${idx}-${doc.id}`}
                      className={`p-4 transition-colors ${
                        isCited
                          ? 'bg-blue-50/70 dark:bg-blue-500/[0.08]'
                          : 'hover:bg-slate-50/70 dark:hover:bg-[#162033]/50'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <FileText
                            className={`w-4 h-4 shrink-0 ${
                              isCited ? 'text-blue-600 dark:text-cyan-400' : 'text-slate-400'
                            }`}
                          />
                          <input
                            type="text"
                            aria-label={`Document ID ${idx + 1}`}
                            value={doc.id}
                            onChange={(e) => updateDoc(idx, { id: e.target.value })}
                            placeholder="D1"
                            className="w-28 px-2 py-1 text-xs font-mono font-semibold rounded border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
                          />
                          {isCited && (
                            <span className="text-xs font-medium text-blue-700 dark:text-cyan-300">
                              Supporting Evidence
                            </span>
                          )}
                          {parsed && (
                            <span className={`text-xs ${authorityTextClass(parsed.authority)}`}>
                              {formatAuthorityLabel(parsed.authority)} · {parsed.temporalStatus.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDoc(idx)}
                          className="self-end sm:self-auto p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded cursor-pointer"
                          aria-label={`Remove ${doc.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        aria-label={`Content for ${doc.id}`}
                        value={doc.content}
                        onChange={(e) => updateDoc(idx, { content: e.target.value })}
                        placeholder="Paste placement policy, official correction, approved waiver, or student academic record text..."
                        className="w-full px-3 py-2 text-xs leading-relaxed rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#090F1D] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                      />
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}

      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-json-title"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex items-center justify-between">
              <div>
                <h3 id="import-json-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Import Placement Records (JSON)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Paste a full payload with <code className="font-mono">question</code> &amp;{' '}
                  <code className="font-mono">documents</code>, or an array of{' '}
                  <code className="font-mono">{`{ id, content }`}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                aria-label="Close import dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    handleFileImport(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload .json File</span>
                </button>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Limits: max 30 docs · 20,000 chars/doc · 1 MB file
                </span>
              </div>

              <textarea
                rows={10}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={
                  '{\n  "question": "Is Aarav eligible for Vertex Cloud?",\n  "evaluationDate": "2026-04-15",\n  "documents": [\n    { "id": "D1", "content": "Final Placement Policy..." }\n  ]\n}'
                }
                className="w-full px-3 py-2.5 font-mono text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#090F1D] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />

              {importError && (
                <div className="rounded-md border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{importError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-[#1E2D45]">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => applyJsonImport(importText)}
                  disabled={!importText.trim()}
                  className="px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
                >
                  Validate &amp; Load Records
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
