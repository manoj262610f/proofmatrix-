import {
  ArrowRight,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FlaskConical,
  SearchCheck,
} from 'lucide-react';
import type {
  AiStatusResponse,
  HealthResponse,
  InvestigationHistoryEntry,
  ReliabilityResponse,
  TestSuiteResponse,
} from '../../../shared/types.ts';
import type { ViewId } from '../Layout.tsx';
import { DecisionTag } from '../ui/DecisionBadge.tsx';
import { DonutChart, HorizontalPassBars } from '../ui/Charts.tsx';

interface CommandCenterViewProps {
  health: HealthResponse | null;
  healthError: string | null;
  aiStatus: AiStatusResponse | null;
  history: InvestigationHistoryEntry[];
  benchmarkSuite: TestSuiteResponse | null;
  adversarialSuite: TestSuiteResponse | null;
  reliabilitySuite: ReliabilityResponse | null;
  loadingSummary: boolean;
  runningSuites: boolean;
  onRefreshStatus: () => void;
  onRunVerificationSuites: () => void;
  onClearHistory: () => void;
  onDeleteHistoryEntry: (id: string) => void;
  onOpenHistoryEntry: (entry: InvestigationHistoryEntry) => void;
  onNavigate: (view: ViewId) => void;
}

export function CommandCenterView({
  health,
  healthError,
  aiStatus,
  history,
  benchmarkSuite,
  adversarialSuite,
  reliabilitySuite,
  loadingSummary,
  runningSuites,
  onRefreshStatus,
  onRunVerificationSuites,
  onClearHistory,
  onDeleteHistoryEntry,
  onOpenHistoryEntry,
  onNavigate,
}: CommandCenterViewProps) {
  // Strictly separate real user investigations from executed benchmark/test fixtures
  const realInvestigations = history.filter((h) => h.source !== 'benchmark');
  const eligibleCount = realInvestigations.filter((h) => h.decision === 'eligible').length;
  const ineligibleCount = realInvestigations.filter((h) => h.decision === 'ineligible').length;
  const insufficientCount = realInvestigations.filter((h) => h.decision === 'insufficient_info').length;

  const avgReduction =
    realInvestigations.length > 0
      ? Math.round(
          realInvestigations.reduce(
            (acc, h) =>
              acc + (h.documentCount > 0 ? ((h.documentCount - h.evidence.length) / h.documentCount) * 100 : 0),
            0
          ) / realInvestigations.length
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-blue-600 dark:text-cyan-400">
            Evidence. Intelligence. Decisions.
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Command Center
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Production overview of real investigations, live API and AI configuration status, and explicitly executed verification suites. No simulated metrics or preloaded activity are shown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRefreshStatus}
            disabled={loadingSummary}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingSummary ? 'animate-spin' : ''}`} />
            <span>Check Status</span>
          </button>
          <button
            type="button"
            onClick={onRunVerificationSuites}
            disabled={runningSuites}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border dark:border-cyan-500/30 text-white hover:bg-slate-800 dark:hover:bg-cyan-500/25 transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>{runningSuites ? 'Executing Suites...' : 'Run Verification Suites'}</span>
          </button>
        </div>
      </div>

      {/* Real Connection Error Banner (if API unreachable) */}
      {healthError && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">API connection error:</span> {healthError}
          </div>
        </div>
      )}

      {/* KPI Strip — honest empty/unexecuted states */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">User Investigations</div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {realInvestigations.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {realInvestigations.length > 0 ? `${avgReduction}% avg reduction` : 'No investigations yet'}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Benchmark Suite</div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {benchmarkSuite ? `${benchmarkSuite.decisionAccuracy}%` : '—'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {benchmarkSuite ? `${benchmarkSuite.passed}/${benchmarkSuite.total} passed` : 'Not executed'}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Adversarial Security</div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
              {adversarialSuite ? `${adversarialSuite.passed}/${adversarialSuite.total}` : '—'}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {adversarialSuite ? `${adversarialSuite.decisionAccuracy}% passed` : 'Not executed'}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gemini AI Service</div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              {aiStatus ? (aiStatus.configured ? 'Configured' : 'Not Configured') : 'Checking...'}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {aiStatus?.configured ? aiStatus.model : 'Deterministic engine active'}
          </div>
        </div>
      </div>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Investigation Outcomes
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Recorded user investigations (separate from test fixtures)
            </p>
          </div>
          {realInvestigations.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <SearchCheck className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No investigations yet.</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Start a real document investigation to see verified decision distributions here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('investigations')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                <span>Open Investigations</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <DonutChart
              centerValue={realInvestigations.length}
              centerLabel="Verdicts"
              segments={[
                { label: 'Eligible', value: eligibleCount, color: '#10b981' },
                { label: 'Ineligible', value: ineligibleCount, color: '#f43f5e' },
                { label: 'Insufficient Info', value: insufficientCount, color: '#f59e0b' },
              ]}
            />
          )}
          <div className="pt-4 border-t border-slate-200 dark:border-[#1E2D45] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {reliabilitySuite
                ? `Reliability: ${reliabilitySuite.passedTrials}/${reliabilitySuite.totalTrials} invariant (${reliabilitySuite.invarianceRate}%)`
                : 'Reliability suite: not executed'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('reliability-testing')}
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium cursor-pointer"
            >
              Open testing
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Executed Verification Results
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {adversarialSuite
                  ? `Actual run across ${adversarialSuite.categorySummary.length} attack categories (${adversarialSuite.total} independent tests)`
                  : 'Results appear only after you execute the test suites.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('adversarial-security')}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Adversarial Security
            </button>
          </div>

          {adversarialSuite ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 pt-1">
              <HorizontalPassBars
                data={adversarialSuite.categorySummary
                  .slice(0, Math.ceil(adversarialSuite.categorySummary.length / 2))
                  .map((c) => ({
                    label: c.category,
                    passed: c.passed,
                    total: c.total,
                  }))}
              />
              <HorizontalPassBars
                data={adversarialSuite.categorySummary
                  .slice(Math.ceil(adversarialSuite.categorySummary.length / 2))
                  .map((c) => ({
                    label: c.category,
                    passed: c.passed,
                    total: c.total,
                  }))}
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-3">
              <FlaskConical className="w-8 h-8 text-slate-400" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Tests have not been executed.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  Run the verification suites to populate benchmark accuracy, adversarial pass rates, and seeded reliability results.
                </p>
              </div>
              <button
                type="button"
                onClick={onRunVerificationSuites}
                disabled={runningSuites}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-800 dark:text-slate-200 hover:border-blue-400 disabled:opacity-50 cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>{runningSuites ? 'Executing Suites...' : 'Execute Verification Suites'}</span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* System Status & Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">System Status</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-600 dark:text-slate-400">API Health (/api/health)</span>
              {health ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  OK (v{health.version})
                </span>
              ) : healthError ? (
                <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium text-xs">
                  <AlertCircle className="w-3.5 h-3.5" />
                  Error
                </span>
              ) : (
                <span className="text-xs text-slate-500">Checking...</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-600 dark:text-slate-400">AI Layer (/api/ai/status)</span>
              {aiStatus ? (
                aiStatus.configured ? (
                  <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-cyan-400 font-medium text-xs">
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiStatus.model}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-slate-400">Not configured</span>
                )
              ) : (
                <span className="text-xs text-slate-500">Checking...</span>
              )}
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-600 dark:text-slate-400">Authoritative Contract</span>
              <span className="font-mono text-xs text-slate-900 dark:text-slate-100">POST /api/context-war</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-600 dark:text-slate-400">Payload Limits</span>
              <span className="font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100">1 MB · 30 docs · ≤5 IDs</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-600 dark:text-slate-400">History Storage</span>
              <span className="text-xs text-slate-700 dark:text-slate-300">Ephemeral memory + local cache</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#162033] cursor-pointer"
          >
            View Configuration &amp; Storage Details
          </button>
        </section>

        <section className="lg:col-span-8 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-[#1E2D45]">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Investigations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Real user investigations (server memory + browser cache; clears on server restart)
              </p>
            </div>
            {realInvestigations.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-[#24324A] text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          {realInvestigations.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No investigations yet.</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Submit a placement eligibility question and supporting records in the Investigations workspace.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('investigations')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                <span>Start Investigation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-[#162033] text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-[#1E2D45]">
                  <tr>
                    <th className="text-left font-medium px-5 py-2.5">Question</th>
                    <th className="text-left font-medium px-3 py-2.5">Decision</th>
                    <th className="text-left font-medium px-3 py-2.5">Evidence</th>
                    <th className="text-right font-medium px-3 py-2.5">Docs / Time</th>
                    <th className="text-right font-medium px-4 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                  {realInvestigations.slice(0, 8).map((entry) => (
                    <tr
                      key={entry.id}
                      onClick={() => onOpenHistoryEntry(entry)}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#162033]/60 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3 max-w-xs">
                        <div className="text-slate-900 dark:text-slate-100 truncate font-medium">
                          {entry.question}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {new Date(entry.timestamp).toLocaleString()}
                          {entry.documents?.length ? ' · Click to open' : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <DecisionTag decision={entry.decision} size="sm" />
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-blue-700 dark:text-cyan-300 whitespace-nowrap">
                        [{entry.evidence.join(', ')}]
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {entry.documentCount} · {entry.durationMs.toFixed(2)}ms
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteHistoryEntry(entry.id);
                          }}
                          aria-label={`Delete investigation ${entry.id}`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
