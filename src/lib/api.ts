import type {
  AiAnalyzeResponse,
  AiStatusResponse,
  BenchmarkCase,
  ContextWarRequest,
  ContextWarResponse,
  CounterfactualRequest,
  CounterfactualResponse,
  DecisionValue,
  HealthResponse,
  InvestigationHistoryEntry,
  InvestigationResult,
  ReliabilityResponse,
  TestSuiteResponse,
} from '../../shared/types.ts';

const HISTORY_CACHE_KEY = 'proofmatrix_history_cache_v2';
const THEME_KEY = 'proofmatrix_theme_v1';
const SIDEBAR_KEY = 'proofmatrix_sidebar_collapsed_v1';

async function parseApiJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Unexpected non-JSON response (HTTP ${res.status})`);
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  async health(): Promise<HealthResponse> {
    const res = await fetch('/api/health', { cache: 'no-store' });
    return parseApiJson(res);
  },

  async aiStatus(): Promise<AiStatusResponse> {
    const res = await fetch('/api/ai/status', { cache: 'no-store' });
    return parseApiJson(res);
  },

  async aiAnalyze(payload: ContextWarRequest): Promise<{ status: number; data: AiAnalyzeResponse }> {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(`Unexpected non-JSON response (HTTP ${res.status})`);
    }
    if (!res.ok && !(parsed && typeof parsed === 'object' && 'deterministicDecision' in parsed)) {
      const errMsg =
        parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : `Request failed with status ${res.status}`;
      throw new Error(errMsg);
    }
    return { status: res.status, data: parsed as AiAnalyzeResponse };
  },

  async contextWar(payload: ContextWarRequest): Promise<ContextWarResponse> {
    const res = await fetch('/api/context-war', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiJson(res);
  },

  async investigate(
    payload: ContextWarRequest & { source?: InvestigationHistoryEntry['source'] }
  ): Promise<InvestigationResult> {
    const res = await fetch('/api/investigate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiJson(res);
  },

  async getInvestigations(): Promise<{ persistence: string; note: string; items: InvestigationHistoryEntry[] }> {
    const res = await fetch('/api/investigations', { cache: 'no-store' });
    return parseApiJson(res);
  },

  async deleteInvestigation(id: string): Promise<{ deleted: boolean; id: string; items: InvestigationHistoryEntry[] }> {
    const res = await fetch(`/api/investigations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return parseApiJson(res);
  },

  async clearInvestigations(): Promise<{ cleared: number; items: InvestigationHistoryEntry[] }> {
    const res = await fetch('/api/investigations', { method: 'DELETE' });
    return parseApiJson(res);
  },

  async getTestCases(): Promise<{ total: number; cases: BenchmarkCase[] }> {
    const res = await fetch('/api/tests/cases', { cache: 'no-store' });
    return parseApiJson(res);
  },

  async runBenchmarks(): Promise<TestSuiteResponse> {
    const res = await fetch('/api/tests/run', { method: 'POST' });
    return parseApiJson(res);
  },

  async runCustomTest(payload: {
    name?: string;
    question: string;
    documents: ContextWarRequest['documents'];
    evaluationDate?: string;
    expectedDecision?: DecisionValue;
  }): Promise<{
    id: string;
    name: string;
    expectedDecision: DecisionValue | null;
    actualDecision: DecisionValue;
    actualEvidence: string[];
    decisionPassed: boolean;
    contractPassed: boolean;
    passed: boolean;
    durationMs: number;
    explanation: string;
    contractResponse: ContextWarResponse;
  }> {
    const res = await fetch('/api/tests/custom', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiJson(res);
  },

  async runCounterfactual(payload: CounterfactualRequest): Promise<CounterfactualResponse> {
    const res = await fetch('/api/counterfactual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiJson(res);
  },

  async runAdversarial(): Promise<TestSuiteResponse> {
    const res = await fetch('/api/tests/adversarial/run', { method: 'POST' });
    return parseApiJson(res);
  },

  async runReliability(seed = 20260415, trials = 64): Promise<ReliabilityResponse> {
    const res = await fetch('/api/tests/reliability/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seed, trials }),
    });
    return parseApiJson(res);
  },
};

export function loadCachedHistory(): InvestigationHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

export function saveCachedHistory(entries: InvestigationHistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function clearCachedHistory(): void {
  try {
    localStorage.removeItem(HISTORY_CACHE_KEY);
  } catch {
    // Ignore storage errors safely
  }
}

export function loadThemePreference(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors safely
  }
}

export function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore storage errors safely
  }
}
