import { useState, useEffect } from 'react';
import { GitCompareArrows, RotateCcw, AlertCircle, ArrowRight } from 'lucide-react';
import type { CounterfactualResponse, PlacementDocument } from '../../../shared/types.ts';
import { api } from '../../lib/api.ts';
import { DecisionTag } from '../ui/DecisionBadge.tsx';
import type { ViewId } from '../Layout.tsx';

interface CounterfactualViewProps {
  question: string;
  originalDocuments: PlacementDocument[];
  evaluationDate: string;
  onNavigate: (view: ViewId) => void;
}

export function CounterfactualView({
  question,
  originalDocuments,
  evaluationDate,
  onNavigate,
}: CounterfactualViewProps) {
  const [selectedDocId, setSelectedDocId] = useState<string>(originalDocuments[0]?.id || '');
  const [modifiedDocs, setModifiedDocs] = useState<PlacementDocument[]>(originalDocuments);
  const [changeLabel, setChangeLabel] = useState('Custom factual/policy modification');
  const [result, setResult] = useState<CounterfactualResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setModifiedDocs(originalDocuments);
    if (originalDocuments.length > 0 && !originalDocuments.some((d) => d.id === selectedDocId)) {
      setSelectedDocId(originalDocuments[0].id);
    }
    setResult(null);
  }, [originalDocuments]);

  if (originalDocuments.length === 0 || !question.trim()) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-12 text-center space-y-4">
        <GitCompareArrows className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500" />
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Counterfactual Analysis</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Load or enter an investigation in the Investigations workspace first to test how factual or policy modifications affect the decision and minimal evidence set.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('investigations')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
        >
          <span>Open Investigations</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const activeDoc = modifiedDocs.find((d) => d.id === selectedDocId) || modifiedDocs[0];

  const runComparison = async (docsToTest: PlacementDocument[], label: string) => {
    setError(null);
    setRunning(true);
    try {
      const res = await api.runCounterfactual({
        question,
        originalDocuments,
        modifiedDocuments: docsToTest,
        evaluationDate: evaluationDate || undefined,
        changeLabel: label,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Counterfactual evaluation failed.');
    } finally {
      setRunning(false);
    }
  };

  const applyPreset = (label: string, mutator: (docs: PlacementDocument[]) => PlacementDocument[]) => {
    const mutated = mutator(originalDocuments.map((d) => ({ ...d })));
    setModifiedDocs(mutated);
    setChangeLabel(label);
    runComparison(mutated, label);
  };

  const updateSelectedContent = (content: string) => {
    if (!activeDoc) return;
    setModifiedDocs((prev) => prev.map((d) => (d.id === activeDoc.id ? { ...d, content } : d)));
  };

  const resetAll = () => {
    setModifiedDocs(originalDocuments);
    setChangeLabel('Custom factual/policy modification');
    setResult(null);
    setError(null);
  };

  // Detect if canonical 30-doc scenario is loaded so presets are crisp & meaningful
  const hasD6 = originalDocuments.some((d) => d.id === 'D6' && d.content.includes('Aarav Mehta'));
  const hasD7 = originalDocuments.some((d) => d.id === 'D7' && d.content.toLowerCase().includes('waiver'));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Counterfactual Analysis
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Modify a student fact, waiver, or policy threshold and recompute live to inspect whether the decision reverses and how the minimal evidence set changes.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => runComparison(modifiedDocs, changeLabel)}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
          >
            <GitCompareArrows className="w-3.5 h-3.5" />
            <span>{running ? 'Simulating...' : 'Run Counterfactual'}</span>
          </button>
        </div>
      </div>

      {/* Quick Scenario Perturbations */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
        <div className="text-xs font-medium text-slate-600 dark:text-slate-400">One-Click Counterfactual Mutations</div>
        <div className="flex flex-wrap gap-2">
          {hasD6 && (
            <>
              <button
                type="button"
                onClick={() =>
                  applyPreset('Drop CGPA below waiver floor (6.80)', (docs) =>
                    docs.map((d) => (d.id === 'D6' ? { ...d, content: d.content.replace(/7\.35/, '6.80') } : d))
                  )
                }
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
              >
                Lower CGPA to 6.80
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset('Add 1 active backlog to student record', (docs) =>
                    docs.map((d) =>
                      d.id === 'D6' || d.id === 'D30'
                        ? { ...d, content: d.content.replace(/Active backlogs:\s*0/i, 'Active backlogs: 1') }
                        : d
                    )
                  )
                }
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
              >
                Add 1 Active Backlog
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset('Raise CGPA to 7.80 (exceeds correction without waiver)', (docs) =>
                    docs.map((d) => (d.id === 'D6' ? { ...d, content: d.content.replace(/7\.35/, '7.80') } : d))
                  )
                }
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
              >
                Raise CGPA to 7.80
              </button>
            </>
          )}
          {hasD7 && (
            <button
              type="button"
              onClick={() =>
                applyPreset('Revoke Dean waiver D7', (docs) => docs.filter((d) => d.id !== 'D7'))
              }
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
            >
              Remove Approved Waiver
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              applyPreset('Inject equal-authority conflicting CGPA policy (9.0)', (docs) => {
                if (docs.length >= 30) {
                  return docs.map((d) =>
                    d.id === 'D29'
                      ? {
                          ...d,
                          content: 'Final Placement Policy. Drive: Vertex Cloud. Issued: 2026-03-20. Minimum CGPA: 9.0.',
                        }
                      : d
                  );
                }
                return [
                  ...docs,
                  {
                    id: 'POL-CONF',
                    content: 'Final Placement Policy. Minimum CGPA: 9.0.',
                  },
                ];
              })
            }
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
          >
            Inject Conflicting Policy
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Comparison Result */}
      {result && (
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Counterfactual Outcome</div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{result.changeLabel}</h3>
            </div>
            <span
              className={`text-xs font-semibold px-3 py-1.5 rounded border ${
                result.reversed
                  ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-700 dark:text-slate-300'
              }`}
            >
              {result.reversed ? 'Decision Reversed' : 'Decision Unchanged'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
            <div className="md:col-span-5 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] p-4 space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">Original Baseline</div>
              <DecisionTag decision={result.originalDecision} size="lg" />
              <div className="font-mono text-xs text-slate-700 dark:text-slate-300 pt-1">
                Evidence: [{result.originalEvidence.join(', ')}]
              </div>
            </div>

            <div className="md:col-span-1 flex justify-center text-slate-400">
              <ArrowRight className="w-5 h-5" />
            </div>

            <div className="md:col-span-5 rounded-md border border-blue-200 dark:border-blue-500/30 bg-blue-50/50 dark:bg-blue-500/[0.08] p-4 space-y-2">
              <div className="text-xs text-blue-700 dark:text-cyan-300">Modified Scenario</div>
              <DecisionTag decision={result.modifiedDecision} size="lg" />
              <div className="font-mono text-xs text-slate-700 dark:text-slate-200 pt-1">
                Evidence: [{result.modifiedEvidence.join(', ')}]
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-[#1E2D45] text-sm">
            <p className="text-slate-700 dark:text-slate-300">{result.explanation}</p>
            <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-600 dark:text-slate-400">
              <span>Added IDs: [{result.addedEvidence.join(', ') || 'none'}]</span>
              <span>Removed IDs: [{result.removedEvidence.join(', ') || 'none'}]</span>
              <span>Edited Docs: [{result.changedDocumentIds.join(', ') || 'none'}]</span>
            </div>
          </div>
        </section>
      )}

      {/* Inline Editor */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4 space-y-1.5">
            <label htmlFor="cf-doc-select" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Select Record to Edit
            </label>
            <select
              id="cf-doc-select"
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
            >
              {modifiedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.id} — {d.content.slice(0, 48)}...
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-8 space-y-1.5">
            <label htmlFor="cf-label" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Modification Description
            </label>
            <input
              id="cf-label"
              type="text"
              value={changeLabel}
              onChange={(e) => setChangeLabel(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {activeDoc && (
          <div className="space-y-1.5">
            <label htmlFor="cf-content" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Modified Content for <span className="font-mono">{activeDoc.id}</span>
            </label>
            <textarea
              id="cf-content"
              rows={4}
              value={activeDoc.content}
              onChange={(e) => updateSelectedContent(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs leading-relaxed rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#090F1D] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        )}
      </section>
    </div>
  );
}
