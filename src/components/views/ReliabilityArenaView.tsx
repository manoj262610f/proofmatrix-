import { useState } from 'react';
import { Play, CheckCircle2, AlertCircle, FlaskConical } from 'lucide-react';
import type { DecisionValue, ReliabilityResponse, TestSuiteResponse } from '../../../shared/types.ts';
import { api } from '../../lib/api.ts';
import { DecisionTag } from '../ui/DecisionBadge.tsx';
import { HorizontalPassBars } from '../ui/Charts.tsx';

interface ReliabilityArenaViewProps {
  benchmarkSuite: TestSuiteResponse | null;
  reliabilitySuite: ReliabilityResponse | null;
  runningBenchmarks: boolean;
  runningReliability: boolean;
  onRunBenchmarks: () => void;
  onRunReliability: (seed: number, trials: number) => void;
}

export function ReliabilityArenaView({
  benchmarkSuite,
  reliabilitySuite,
  runningBenchmarks,
  runningReliability,
  onRunBenchmarks,
  onRunReliability,
}: ReliabilityArenaViewProps) {
  const [seed, setSeed] = useState(20260415);
  const [trials, setTrials] = useState(64);

  // Custom test execution state (isolated from production user investigations)
  const [customName, setCustomName] = useState('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [customExpected, setCustomExpected] = useState<DecisionValue>('eligible');
  const [customDocsJson, setCustomDocsJson] = useState('[\n  { "id": "D1", "content": "" }\n]');
  const [customRunning, setCustomRunning] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customOutput, setCustomOutput] = useState<Awaited<ReturnType<typeof api.runCustomTest>> | null>(null);

  const runCustom = async () => {
    setCustomError(null);
    setCustomOutput(null);
    let parsedDocs;
    try {
      parsedDocs = JSON.parse(customDocsJson);
    } catch {
      setCustomError('Documents JSON is malformed. Provide an array of { "id", "content" } objects.');
      return;
    }
    setCustomRunning(true);
    try {
      const res = await api.runCustomTest({
        name: customName || 'Custom Test Case',
        question: customQuestion,
        documents: parsedDocs,
        expectedDecision: customExpected,
      });
      setCustomOutput(res);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Custom test failed.');
    } finally {
      setCustomRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Reliability and Testing
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Test fixtures run completely separately from real user investigations. No statistics are displayed until executed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRunBenchmarks}
            disabled={runningBenchmarks}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningBenchmarks ? 'Running...' : 'Run Benchmarks'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRunReliability(seed, trials)}
            disabled={runningReliability}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningReliability ? 'Running...' : 'Run Reliability Stress'}</span>
          </button>
        </div>
      </div>

      {/* Canonical Benchmarks */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Canonical Benchmark Suite</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {benchmarkSuite
                ? `Decision ${benchmarkSuite.decisionAccuracy}% · Evidence ${benchmarkSuite.evidenceAccuracy}% · Contract ${benchmarkSuite.contractCompliance}% · ${benchmarkSuite.durationMs.toFixed(2)}ms`
                : 'Tests have not been executed.'}
            </p>
          </div>
        </div>
        {benchmarkSuite ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">ID</th>
                  <th className="text-left font-medium px-3 py-2.5">Case Name</th>
                  <th className="text-left font-medium px-3 py-2.5">Expected</th>
                  <th className="text-left font-medium px-3 py-2.5">Actual</th>
                  <th className="text-left font-medium px-3 py-2.5">Evidence</th>
                  <th className="text-right font-medium px-4 py-2.5">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                {benchmarkSuite.results.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">{r.id}</td>
                    <td className="px-3 py-2.5 text-slate-800 dark:text-slate-200">
                      <div>{r.name}</div>
                      {r.reason && <div className="text-rose-600 dark:text-rose-400 mt-0.5">{r.reason}</div>}
                    </td>
                    <td className="px-3 py-2.5"><DecisionTag decision={r.expectedDecision} size="sm" /></td>
                    <td className="px-3 py-2.5"><DecisionTag decision={r.actualDecision} size="sm" /></td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-400">[{r.actualEvidence.join(', ')}]</td>
                    <td className="px-4 py-2.5 text-right">
                      {r.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" /> Fail
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
            <FlaskConical className="w-6 h-6 text-slate-400" />
            <span>Click "Run Benchmarks" to execute the canonical regression suite.</span>
          </div>
        )}
      </section>

      {/* Seeded Reliability Stress */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Seeded Reliability Perturbations
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tests order invariance, random document ID relabeling, irrelevant noise injection, and combined stress.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              Seed
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 1)}
                className="w-24 px-2 py-1 font-mono rounded border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
              Trials
              <input
                type="number"
                min={8}
                max={120}
                value={trials}
                onChange={(e) => setTrials(Math.max(8, Math.min(120, Number(e.target.value) || 16)))}
                className="w-16 px-2 py-1 font-mono rounded border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        </div>

        {reliabilitySuite ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2">
            <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                <div className="text-slate-500 dark:text-slate-400">Invariant Trials</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {reliabilitySuite.passedTrials}/{reliabilitySuite.totalTrials}
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                <div className="text-slate-500 dark:text-slate-400">Invariance Rate</div>
                <div className="mt-1 font-mono text-xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {reliabilitySuite.invarianceRate}%
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                <div className="text-slate-500 dark:text-slate-400">Avg Latency</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {reliabilitySuite.avgDurationMs}ms
                </div>
              </div>
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                <div className="text-slate-500 dark:text-slate-400">Max Evidence IDs</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {reliabilitySuite.maxEvidenceObserved} / 5
                </div>
              </div>
            </div>
            <div className="lg:col-span-7">
              <HorizontalPassBars
                data={reliabilitySuite.perturbationSummary.map((p) => ({
                  label: p.perturbation.replace('_', ' '),
                  passed: p.passed,
                  total: p.total,
                }))}
              />
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Tests have not been executed. Choose a seed and trial count, then click "Run Reliability Stress".
          </div>
        )}
      </section>

      {/* Custom Test Execution */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Custom Test Runner</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Executes directly via <code className="font-mono">POST /api/tests/custom</code> without polluting user investigation history.
            </p>
          </div>
          <button
            type="button"
            onClick={runCustom}
            disabled={customRunning || !customQuestion.trim()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border dark:border-cyan-500/30 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{customRunning ? 'Running...' : 'Run Custom Test'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Test case name"
            className="px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
          />
          <input
            type="text"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder="Eligibility question to verify"
            className="px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
          />
          <select
            aria-label="Expected decision"
            value={customExpected}
            onChange={(e) => setCustomExpected(e.target.value as DecisionValue)}
            className="px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-900 dark:text-slate-100"
          >
            <option value="eligible">Expected: eligible</option>
            <option value="ineligible">Expected: ineligible</option>
            <option value="insufficient_info">Expected: insufficient_info</option>
          </select>
        </div>

        <textarea
          rows={6}
          aria-label="Custom documents JSON"
          value={customDocsJson}
          onChange={(e) => setCustomDocsJson(e.target.value)}
          className="w-full px-3.5 py-2.5 text-xs font-mono rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-950 text-cyan-200"
        />

        {customError && <div className="text-xs text-rose-600 dark:text-rose-400">{customError}</div>}

        {customOutput && (
          <div className="rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <DecisionTag decision={customOutput.actualDecision} size="sm" />
                <span className="font-mono text-slate-700 dark:text-slate-200">
                  [{customOutput.actualEvidence.join(', ')}]
                </span>
              </div>
              <span
                className={`font-semibold ${
                  customOutput.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {customOutput.passed ? 'PASS' : 'FAIL'} · {customOutput.durationMs.toFixed(2)}ms
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">{customOutput.explanation}</p>
          </div>
        )}
      </section>
    </div>
  );
}
