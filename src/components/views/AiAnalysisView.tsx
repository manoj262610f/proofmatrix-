import { useState } from 'react';
import {
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  FileWarning,
  Info,
  Scale,
  RefreshCw,
} from 'lucide-react';
import type {
  AiAnalyzeResponse,
  AiFactClassification,
  AiStatusResponse,
  InvestigationResult,
  PlacementDocument,
} from '../../../shared/types.ts';
import { api } from '../../lib/api.ts';
import { DecisionTag } from '../ui/DecisionBadge.tsx';
import type { ViewId } from '../Layout.tsx';

interface AiAnalysisViewProps {
  question: string;
  documents: PlacementDocument[];
  evaluationDate: string;
  latestResult: InvestigationResult | null;
  aiStatus: AiStatusResponse | null;
  onRefreshAiStatus: () => void;
  onInvestigationComplete: (result: InvestigationResult, source: 'manual' | 'benchmark') => void;
  onNavigate: (view: ViewId) => void;
}

const FACT_CLASS_STYLES: Record<AiFactClassification, string> = {
  confirmed: 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10',
  inferred: 'text-blue-700 dark:text-cyan-300 border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10',
  uncertain: 'text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10',
  missing: 'text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600/40 bg-slate-100/70 dark:bg-slate-500/10',
  contradictory: 'text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10',
};

const SEVERITY_STYLES: Record<'high' | 'medium' | 'low', string> = {
  high: 'text-rose-700 dark:text-rose-400 font-semibold',
  medium: 'text-amber-700 dark:text-amber-400 font-semibold',
  low: 'text-slate-600 dark:text-slate-400 font-medium',
};

export function AiAnalysisView({
  question,
  documents,
  evaluationDate,
  latestResult,
  aiStatus,
  onRefreshAiStatus,
  onInvestigationComplete,
  onNavigate,
}: AiAnalysisViewProps) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AiAnalyzeResponse | null>(null);
  const [factFilter, setFactFilter] = useState<'all' | AiFactClassification>('all');

  const canRun = question.trim().length > 0 && documents.length > 0;

  const runAiAnalysis = async () => {
    if (!canRun) return;
    setError(null);
    setRunning(true);
    try {
      const { data } = await api.aiAnalyze({
        question,
        documents,
        evaluationDate: evaluationDate || undefined,
      });
      setResponse(data);
      if (data.deterministicInvestigation) {
        onInvestigationComplete(data.deterministicInvestigation, 'manual');
      }
      onRefreshAiStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute AI analysis.');
    } finally {
      setRunning(false);
    }
  };

  const ai = response?.aiAnalysis;
  const filteredFacts = (ai?.extractedFacts ?? []).filter(
    (f) => factFilter === 'all' || f.classification === factFilter
  );

  const deterministicDecision = response?.deterministicDecision ?? latestResult?.decision ?? null;
  const deterministicEvidence = response?.deterministicEvidence ?? latestResult?.evidence ?? [];
  const deterministicExplanation = response?.deterministicExplanation ?? latestResult?.explanation ?? '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            AI Analysis
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Server-side Gemini document intelligence layered on top of the deterministic decision engine. AI findings are advisory only and never override deterministic eligibility verdicts.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefreshAiStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Status</span>
          </button>
          <button
            type="button"
            onClick={runAiAnalysis}
            disabled={running || !canRun}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{running ? 'Analyzing...' : 'Run AI Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Service Configuration Strip */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {aiStatus?.configured ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
          )}
          <div className="space-y-0.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {aiStatus?.configured
                ? `Gemini AI configured (${aiStatus.model || aiStatus.configuredModelDefault})`
                : 'AI service is not configured.'}
            </div>
            <p className="text-slate-600 dark:text-slate-400">
              {aiStatus?.configured
                ? 'Server-side API credentials are present. Documents are enclosed inside untrusted XML delimiters and cited IDs are verified before display.'
                : 'Set GEMINI_API_KEY in the server environment or Cloudflare Worker secrets to enable advisory Gemini analysis. The deterministic engine remains fully operational.'}
            </p>
          </div>
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
          Authority: Deterministic Engine
        </div>
      </section>

      {/* No active workspace prompt */}
      {!canRun && (
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-12 text-center space-y-4">
          <Sparkles className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500" />
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              No active investigation documents
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
              Enter a question and add placement documents in the Investigations workspace (or load a test fixture) before running advisory AI analysis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('investigations')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
          >
            <span>Open Investigations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Error banner */}
      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-4 flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">AI Analysis Request Failed</div>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Non-200 AI fallback notice (e.g. 503 unconfigured / 429 / 502) */}
      {response && !response.available && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <FileWarning className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">
              {response.code === 'AI_NOT_CONFIGURED'
                ? 'AI service is not configured.'
                : `AI layer unavailable (${response.code || 'ERROR'})`}
            </div>
            <p>{response.error || 'Advisory AI analysis could not be completed. Showing the authoritative deterministic result below.'}</p>
          </div>
        </div>
      )}

      {/* Authoritative Deterministic Verdict Card */}
      {canRun && (
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Authoritative Deterministic Verdict
              </h3>
            </div>
            {deterministicDecision ? (
              <DecisionTag decision={deterministicDecision} />
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">Not evaluated yet</span>
            )}
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {question}
          </p>
          {deterministicDecision ? (
            <>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {deterministicExplanation}
              </p>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                Minimal Evidence ({deterministicEvidence.length}): [{deterministicEvidence.join(', ')}]
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click <span className="font-semibold">Run AI Analysis</span> to execute the deterministic engine and request advisory Gemini intelligence across {documents.length} document{documents.length === 1 ? '' : 's'}.
            </p>
          )}
        </section>
      )}

      {/* Gemini Advisory Analysis Results */}
      {ai && (
        <div className="space-y-6">
          {/* Advisory Notice */}
          <div className="rounded-lg border border-blue-200 dark:border-blue-500/25 bg-blue-50/70 dark:bg-blue-500/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-blue-900 dark:text-cyan-200">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                <strong>AI-generated — subordinate to deterministic engine.</strong> Review every statement against source documents.
              </span>
            </div>
            <div className="font-mono text-[11px] text-blue-800 dark:text-cyan-300">
              Model: {response?.model || aiStatus?.configuredModelDefault}
              {response?.generatedAt ? ` · ${new Date(response.generatedAt).toLocaleTimeString()}` : ''}
            </div>
          </div>

          {ai.droppedUnverifiedReferences > 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              Grounding guard removed <strong>{ai.droppedUnverifiedReferences}</strong> unverified document reference{ai.droppedUnverifiedReferences === 1 ? '' : 's'} that did not match any submitted document ID.
            </div>
          )}

          {/* Summary & Grounded Explanation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Executive Summary</h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{ai.summary}</p>
            </section>
            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Grounded Explanation</h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {ai.groundedExplanation}
              </p>
            </section>
          </div>

          {/* Fact Extraction Table */}
          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Key Fact Extraction ({ai.extractedFacts.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Classified as confirmed, inferred, uncertain, missing, or contradictory.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'confirmed', 'inferred', 'uncertain', 'missing', 'contradictory'] as const).map((cls) => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setFactFilter(cls)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border capitalize cursor-pointer ${
                      factFilter === cls
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-[#162033] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#24324A]'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>
            {filteredFacts.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                No extracted facts match the selected classification filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="text-left font-medium px-5 py-2.5 w-28">Document</th>
                      <th className="text-left font-medium px-4 py-2.5 w-36">Classification</th>
                      <th className="text-left font-medium px-5 py-2.5">Statement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                    {filteredFacts.map((fact, idx) => (
                      <tr key={`${fact.documentId}-${idx}`}>
                        <td className="px-5 py-3 font-mono font-semibold text-blue-700 dark:text-cyan-300">
                          {fact.documentId || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium capitalize ${
                              FACT_CLASS_STYLES[fact.classification]
                            }`}
                          >
                            {fact.classification}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700 dark:text-slate-300 leading-relaxed">
                          {fact.statement}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Policy Observations & Contradictions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Policy Observations ({ai.policyObservations.length})
              </h3>
              {ai.policyObservations.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No additional policy observations reported.</p>
              ) : (
                <ul className="space-y-2.5">
                  {ai.policyObservations.map((obs, idx) => (
                    <li
                      key={`${obs.documentId}-${idx}`}
                      className="p-3 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-blue-700 dark:text-cyan-300">{obs.documentId}</span>
                        <span className="text-slate-500 dark:text-slate-400 font-medium">{obs.relationship}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{obs.note}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Potential Contradictions ({ai.contradictions.length})
              </h3>
              {ai.contradictions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No contradictions flagged by AI analysis.</p>
              ) : (
                <ul className="space-y-2.5">
                  {ai.contradictions.map((c, idx) => (
                    <li
                      key={idx}
                      className="p-3 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                          [{c.documentIds.join(', ')}]
                        </span>
                        <span className={`uppercase text-[10px] tracking-wide ${SEVERITY_STYLES[c.severity]}`}>
                          {c.severity}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{c.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Missing Info, Exceptions, Risk Indicators */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Missing Information ({ai.missingInformation.length})
              </h3>
              {ai.missingInformation.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No missing information highlighted.</p>
              ) : (
                <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {ai.missingInformation.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">{item}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Potential Exceptions ({ai.potentialExceptions.length})
              </h3>
              {ai.potentialExceptions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No exceptions or waivers identified.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {ai.potentialExceptions.map((exc, idx) => (
                    <li key={idx} className="p-2.5 rounded border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033]">
                      <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{exc.documentId}</div>
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">{exc.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Risk Indicators ({ai.riskIndicators.length})
                </h3>
              </div>
              {ai.riskIndicators.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No prompt-injection, spoofing, or ambiguity indicators reported.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {ai.riskIndicators.map((risk, idx) => (
                    <li key={idx} className="p-2.5 rounded border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-amber-800 dark:text-amber-300">{risk.documentId}</span>
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">{risk.type}</span>
                      </div>
                      <p className="mt-0.5 text-amber-900 dark:text-amber-100">{risk.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Confidence Limitations */}
          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Confidence Limitations</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {ai.confidenceLimitations || 'No additional limitations returned.'}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
