import { useState, useEffect, useCallback } from 'react';
import { Layout, type ViewId } from './components/Layout.tsx';
import { CommandCenterView } from './components/views/CommandCenterView.tsx';
import { ContextWarView } from './components/views/ContextWarView.tsx';
import { EvidenceGraphView } from './components/views/EvidenceGraphView.tsx';
import { PolicyTimelineView } from './components/views/PolicyTimelineView.tsx';
import { AiAnalysisView } from './components/views/AiAnalysisView.tsx';
import { CounterfactualView } from './components/views/CounterfactualView.tsx';
import { AdversarialLabView } from './components/views/AdversarialLabView.tsx';
import { ReliabilityArenaView } from './components/views/ReliabilityArenaView.tsx';
import { SettingsView } from './components/views/SettingsView.tsx';
import {
  api,
  clearCachedHistory,
  loadCachedHistory,
  loadSidebarCollapsed,
  loadThemePreference,
  saveCachedHistory,
  saveSidebarCollapsed,
  saveThemePreference,
} from './lib/api.ts';
import type {
  AiStatusResponse,
  BenchmarkCase,
  HealthResponse,
  InvestigationHistoryEntry,
  InvestigationResult,
  PlacementDocument,
  ReliabilityResponse,
  TestSuiteResponse,
} from '../shared/types.ts';

function mergeHistory(
  serverItems: InvestigationHistoryEntry[],
  cachedItems: InvestigationHistoryEntry[]
): InvestigationHistoryEntry[] {
  const byId = new Map<string, InvestigationHistoryEntry>();
  for (const item of [...serverItems, ...cachedItems]) {
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
    } else if (!existing.documents && item.documents) {
      byId.set(item.id, {
        ...existing,
        documents: item.documents,
        evaluationDate: existing.evaluationDate || item.evaluationDate,
      });
    }
  }
  return Array.from(byId.values())
    .slice(0, 100)
    .map((entry, idx) => (idx < 30 ? entry : { ...entry, documents: undefined }));
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('command-center');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadThemePreference());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => loadSidebarCollapsed());

  // Clean workspace state (no fake/demo scenario preloaded as active user data)
  const [question, setQuestion] = useState<string>('');
  const [documents, setDocuments] = useState<PlacementDocument[]>([]);
  const [evaluationDate, setEvaluationDate] = useState<string>('');
  const [benchmarks, setBenchmarks] = useState<BenchmarkCase[]>([]);
  const [latestResult, setLatestResult] = useState<InvestigationResult | null>(null);

  // Live API & AI configuration state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [history, setHistory] = useState<InvestigationHistoryEntry[]>(() => loadCachedHistory());

  // Explicitly executed verification suite results (never fabricated or auto-run on mount)
  const [benchmarkSuite, setBenchmarkSuite] = useState<TestSuiteResponse | null>(null);
  const [adversarialSuite, setAdversarialSuite] = useState<TestSuiteResponse | null>(null);
  const [reliabilitySuite, setReliabilitySuite] = useState<ReliabilityResponse | null>(null);

  const [loadingSummary, setLoadingSummary] = useState(false);
  const [runningSuites, setRunningSuites] = useState(false);
  const [runningBenchmarks, setRunningBenchmarks] = useState(false);
  const [runningAdversarial, setRunningAdversarial] = useState(false);
  const [runningReliability, setRunningReliability] = useState(false);

  // Apply dual theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveSidebarCollapsed(sidebarCollapsed);
  }, [sidebarCollapsed]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  const refreshHistory = useCallback(async () => {
    try {
      const server = await api.getInvestigations();
      const merged = mergeHistory(server.items, loadCachedHistory());
      setHistory(merged);
      saveCachedHistory(merged);
    } catch {
      // Keep browser cached history visible if server is unreachable
    }
  }, []);

  const refreshAiStatus = useCallback(async () => {
    try {
      const status = await api.aiStatus();
      setAiStatus(status);
    } catch {
      setAiStatus(null);
    }
  }, []);

  const refreshSystemStatus = useCallback(async () => {
    setLoadingSummary(true);
    setHealthError(null);
    try {
      const [h, ai, casesRes, inv] = await Promise.all([
        api.health(),
        api.aiStatus(),
        api.getTestCases(),
        api.getInvestigations(),
      ]);
      setHealth(h);
      setAiStatus(ai);
      setBenchmarks(casesRes.cases);
      const merged = mergeHistory(inv.items, loadCachedHistory());
      setHistory(merged);
      saveCachedHistory(merged);
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : 'Unable to reach API');
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  useEffect(() => {
    refreshSystemStatus();
  }, [refreshSystemStatus]);

  const handleInvestigationComplete = useCallback(
    (result: InvestigationResult, source: 'manual' | 'benchmark' = 'manual') => {
      setLatestResult(result);
      const snapshotDocs =
        result.question === question && documents.length === result.minimizationStats.totalDocuments
          ? documents.map((d) => ({ id: d.id, content: d.content }))
          : result.parsedDocuments.map((d) => ({ id: d.id, content: d.content }));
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
        evaluationDate: result.evaluationDate,
        documents: snapshotDocs,
      };
      setHistory((prev) => {
        const next = mergeHistory([entry], prev);
        saveCachedHistory(next);
        return next;
      });
      refreshHistory();
    },
    [question, documents, refreshHistory]
  );

  const handleOpenHistoryEntry = useCallback(async (entry: InvestigationHistoryEntry) => {
    setQuestion(entry.question);
    setEvaluationDate(entry.evaluationDate || '');
    if (entry.documents && entry.documents.length > 0) {
      const clonedDocs = entry.documents.map((d) => ({ id: d.id, content: d.content }));
      setDocuments(clonedDocs);
      setActiveView('investigations');
      try {
        const result = await api.investigate({
          question: entry.question,
          documents: clonedDocs,
          evaluationDate: entry.evaluationDate || undefined,
          source: entry.source,
        });
        setLatestResult(result);
      } catch {
        setLatestResult(null);
      }
    } else {
      setDocuments([]);
      setLatestResult(null);
      setActiveView('investigations');
    }
  }, []);

  const handleDeleteHistoryEntry = useCallback(async (id: string) => {
    try {
      await api.deleteInvestigation(id);
    } catch {
      // Remove from client state & cache even if server memory reset
    }
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveCachedHistory(next);
      return next;
    });
  }, []);

  const handleClearHistory = async () => {
    try {
      await api.clearInvestigations();
    } catch {
      // Still clear local cache
    }
    setHistory([]);
    clearCachedHistory();
  };

  const handleLoadPreset = (preset: BenchmarkCase) => {
    setQuestion(preset.question);
    setDocuments(preset.documents.map((d) => ({ ...d })));
    setEvaluationDate(preset.evaluationDate || '');
    setLatestResult(null);
  };

  const handleResetWorkspace = () => {
    setQuestion('');
    setDocuments([]);
    setEvaluationDate('');
    setLatestResult(null);
  };

  const handleRunVerificationSuites = async () => {
    setRunningSuites(true);
    setRunningBenchmarks(true);
    setRunningAdversarial(true);
    setRunningReliability(true);
    try {
      const [bm, adv, rel] = await Promise.all([
        api.runBenchmarks(),
        api.runAdversarial(),
        api.runReliability(20260415, 64),
      ]);
      setBenchmarkSuite(bm);
      setAdversarialSuite(adv);
      setReliabilitySuite(rel);
    } finally {
      setRunningSuites(false);
      setRunningBenchmarks(false);
      setRunningAdversarial(false);
      setRunningReliability(false);
    }
  };

  const handleRunBenchmarks = async () => {
    setRunningBenchmarks(true);
    try {
      const bm = await api.runBenchmarks();
      setBenchmarkSuite(bm);
    } finally {
      setRunningBenchmarks(false);
    }
  };

  const handleRunAdversarial = async () => {
    setRunningAdversarial(true);
    try {
      const adv = await api.runAdversarial();
      setAdversarialSuite(adv);
    } finally {
      setRunningAdversarial(false);
    }
  };

  const handleRunReliability = async (seed: number, trials: number) => {
    setRunningReliability(true);
    try {
      const rel = await api.runReliability(seed, trials);
      setReliabilitySuite(rel);
    } finally {
      setRunningReliability(false);
    }
  };

  return (
    <Layout
      activeView={activeView}
      onSelectView={setActiveView}
      theme={theme}
      onToggleTheme={toggleTheme}
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={toggleSidebar}
      health={health}
      healthError={healthError}
      aiStatus={aiStatus}
      onNewInvestigation={() => setActiveView('investigations')}
    >
      {activeView === 'command-center' && (
        <CommandCenterView
          health={health}
          healthError={healthError}
          aiStatus={aiStatus}
          history={history}
          benchmarkSuite={benchmarkSuite}
          adversarialSuite={adversarialSuite}
          reliabilitySuite={reliabilitySuite}
          loadingSummary={loadingSummary}
          runningSuites={runningSuites}
          onRefreshStatus={refreshSystemStatus}
          onRunVerificationSuites={handleRunVerificationSuites}
          onClearHistory={handleClearHistory}
          onDeleteHistoryEntry={handleDeleteHistoryEntry}
          onOpenHistoryEntry={handleOpenHistoryEntry}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'investigations' && (
        <ContextWarView
          question={question}
          documents={documents}
          evaluationDate={evaluationDate}
          benchmarks={benchmarks}
          latestResult={latestResult}
          history={history}
          onChangeQuestion={setQuestion}
          onChangeDocuments={setDocuments}
          onChangeEvaluationDate={setEvaluationDate}
          onLoadPreset={handleLoadPreset}
          onResetWorkspace={handleResetWorkspace}
          onInvestigationComplete={handleInvestigationComplete}
          onOpenHistoryEntry={handleOpenHistoryEntry}
          onDeleteHistoryEntry={handleDeleteHistoryEntry}
          onClearHistory={handleClearHistory}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'evidence-intelligence' && (
        <EvidenceGraphView investigation={latestResult} onNavigate={setActiveView} />
      )}

      {activeView === 'policy-intelligence' && (
        <PolicyTimelineView investigation={latestResult} onNavigate={setActiveView} />
      )}

      {activeView === 'ai-analysis' && (
        <AiAnalysisView
          question={question}
          documents={documents}
          evaluationDate={evaluationDate}
          latestResult={latestResult}
          aiStatus={aiStatus}
          onRefreshAiStatus={refreshAiStatus}
          onInvestigationComplete={handleInvestigationComplete}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'counterfactual' && (
        <CounterfactualView
          question={question}
          originalDocuments={documents}
          evaluationDate={evaluationDate}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'adversarial-security' && (
        <AdversarialLabView
          suite={adversarialSuite}
          running={runningAdversarial}
          onRun={handleRunAdversarial}
        />
      )}

      {activeView === 'reliability-testing' && (
        <ReliabilityArenaView
          benchmarkSuite={benchmarkSuite}
          reliabilitySuite={reliabilitySuite}
          runningBenchmarks={runningBenchmarks}
          runningReliability={runningReliability}
          onRunBenchmarks={handleRunBenchmarks}
          onRunReliability={handleRunReliability}
        />
      )}

      {activeView === 'settings' && (
        <SettingsView
          theme={theme}
          onToggleTheme={toggleTheme}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          health={health}
          healthError={healthError}
          aiStatus={aiStatus}
          historyCount={history.length}
          loadingStatus={loadingSummary}
          onRefreshStatus={refreshSystemStatus}
          onClearHistory={handleClearHistory}
        />
      )}
    </Layout>
  );
}
