import { useState } from 'react';
import { Play, ShieldCheck, AlertCircle, Search, FlaskConical } from 'lucide-react';
import type { TestSuiteResponse } from '../../../shared/types.ts';
import { DecisionTag } from '../ui/DecisionBadge.tsx';
import { HorizontalPassBars } from '../ui/Charts.tsx';

interface AdversarialLabViewProps {
  suite: TestSuiteResponse | null;
  running: boolean;
  onRun: () => void;
}

export function AdversarialLabView({ suite, running, onRun }: AdversarialLabViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed'>('all');
  const [query, setQuery] = useState('');

  const filtered = (suite?.results ?? []).filter((r) => {
    if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
    if (statusFilter === 'passed' && !r.passed) return false;
    if (statusFilter === 'failed' && r.passed) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Adversarial Security
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {suite
              ? `Actual execution results across ${suite.total} independent adversarial tests in ${suite.categorySummary.length} attack categories.`
              : 'Execute independent tests for draft injection, spoofed corrections, policy conflicts, temporal traps, identity collisions, and prompt injections.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRun}
          disabled={running}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{running ? 'Executing Security Suite...' : 'Run Security Suite'}</span>
        </button>
      </div>

      {suite ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tests Passed (Blocked)</div>
              <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-emerald-700 dark:text-emerald-400">
                {suite.passed}/{suite.total}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tests Failed</div>
              <div className={`mt-2 font-mono tabular-nums text-3xl font-semibold ${suite.failed > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-50'}`}>
                {suite.failed}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Contract Compliance</div>
              <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-slate-50">
                {suite.contractCompliance}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Execution Time</div>
              <div className="mt-2 font-mono tabular-nums text-3xl font-semibold text-slate-900 dark:text-slate-50">
                {suite.durationMs.toFixed(1)}ms
              </div>
            </div>
          </div>

          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Attack Vector Outcomes</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
              <HorizontalPassBars
                data={suite.categorySummary
                  .slice(0, Math.ceil(suite.categorySummary.length / 2))
                  .map((c) => ({ label: c.category, passed: c.passed, total: c.total }))}
              />
              <HorizontalPassBars
                data={suite.categorySummary
                  .slice(Math.ceil(suite.categorySummary.length / 2))
                  .map((c) => ({ label: c.category, passed: c.passed, total: c.total }))}
              />
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter attack category"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="text-xs px-3 py-1.5 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-800 dark:text-slate-200"
                >
                  <option value="all">All {suite.categorySummary.length} categories ({suite.total})</option>
                  {suite.categorySummary.map((c) => (
                    <option key={c.category} value={c.category}>
                      {c.category} ({c.passed}/{c.total})
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-100 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                  {(['all', 'passed', 'failed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 text-xs font-medium rounded capitalize cursor-pointer ${
                        statusFilter === st
                          ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative w-full lg:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search test ID or name..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400 sticky top-0">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">Test ID</th>
                    <th className="text-left font-medium px-3 py-2.5">Category</th>
                    <th className="text-left font-medium px-3 py-2.5">Case &amp; Outcome</th>
                    <th className="text-left font-medium px-3 py-2.5">Expected</th>
                    <th className="text-left font-medium px-3 py-2.5">Actual</th>
                    <th className="text-left font-medium px-3 py-2.5">Evidence</th>
                    <th className="text-right font-medium px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                  {filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-[#162033]/50">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {r.id}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {r.category}
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                        <div>{r.name}</div>
                        {r.reason && <div className="text-rose-600 dark:text-rose-400 mt-0.5">{r.reason}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <DecisionTag decision={r.expectedDecision} size="sm" />
                      </td>
                      <td className="px-3 py-2.5">
                        <DecisionTag decision={r.actualDecision} size="sm" />
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        [{r.actualEvidence.join(', ')}]
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        {r.passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5" /> Attack blocked
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                            <AlertCircle className="w-3.5 h-3.5" /> Test failed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-12 text-center space-y-3">
          <FlaskConical className="w-9 h-9 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Tests have not been executed.
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Security status is never assumed or pre-populated. Click <span className="font-medium">Run Security Suite</span> to execute all adversarial cases live against the engine.
          </p>
        </div>
      )}
    </div>
  );
}
