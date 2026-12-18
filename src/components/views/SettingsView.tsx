import {
  Sun,
  Moon,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Server,
  Shield,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { AiStatusResponse, HealthResponse } from '../../../shared/types.ts';

interface SettingsViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  health: HealthResponse | null;
  healthError: string | null;
  aiStatus: AiStatusResponse | null;
  historyCount: number;
  loadingStatus: boolean;
  onRefreshStatus: () => void;
  onClearHistory: () => void;
}

export function SettingsView({
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  health,
  healthError,
  aiStatus,
  historyCount,
  loadingStatus,
  onRefreshStatus,
  onClearHistory,
}: SettingsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Settings
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Workspace preferences, live API and AI configuration status, storage disclosure, and runtime constraints.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshStatus}
          disabled={loadingStatus}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162033] disabled:opacity-50 shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
          <span>Refresh Runtime Status</span>
        </button>
      </div>

      {/* Appearance & Layout */}
      <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] divide-y divide-slate-200 dark:divide-[#1E2D45]">
        <div className="p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Appearance & Navigation</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Preferences are stored locally in your browser.
          </p>
        </div>
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">Color Theme</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Currently using {theme === 'dark' ? 'dark midnight navy' : 'light slate'} theme.
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-800 dark:text-slate-100 hover:border-blue-400 shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'} Theme</span>
          </button>
        </div>
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">Sidebar Layout</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Desktop sidebar is currently {sidebarCollapsed ? 'collapsed to icons' : 'expanded with labels'}.
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleSidebar}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-800 dark:text-slate-100 hover:border-blue-400 shrink-0 cursor-pointer"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            <span>{sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}</span>
          </button>
        </div>
      </section>

      {/* API Health & AI Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Same-Origin API Health</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Status</span>
              {health ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected (HTTP 200)
                </span>
              ) : healthError ? (
                <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5" /> Unavailable
                </span>
              ) : (
                <span className="text-slate-500">Checking...</span>
              )}
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Service</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{health?.service || '—'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Application Version</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">v{health?.version || '2.0.0'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500 dark:text-slate-400">Deployment Model</span>
              <span className="text-slate-800 dark:text-slate-200">Single Cloudflare Pages Project</span>
            </div>
          </div>
          {healthError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 p-2.5 rounded border border-rose-200 dark:border-rose-500/30">
              {healthError}
            </p>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">AI Layer Configuration</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Status</span>
              {aiStatus?.configured ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                </span>
              ) : (
                <span className="text-amber-700 dark:text-amber-400 font-medium">Not configured</span>
              )}
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Provider</span>
              <span className="text-slate-800 dark:text-slate-200">Google Gemini (Server-Side)</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-[#1E2D45]">
              <span className="text-slate-500 dark:text-slate-400">Active / Default Model</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {aiStatus?.model || aiStatus?.configuredModelDefault || 'gemini-4-hydrogen'}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-slate-500 dark:text-slate-400">Decision Authority</span>
              <span className="text-slate-800 dark:text-slate-200">Deterministic Engine Only</span>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            API secrets are never entered in the browser or shipped to client bundles. Configure <span className="font-mono">GEMINI_API_KEY</span> via your server environment or Cloudflare Pages project secrets.
          </p>
        </section>
      </div>

      {/* Data Handling & Payload Limits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Data Handling & Storage</h3>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            No external database is attached. Investigation history is stored in ephemeral runtime memory on the server and cached locally inside this browser&apos;s <span className="font-mono">localStorage</span> (up to 100 entries; document snapshots retained for the latest 30 entries). History is not synced across devices or guaranteed to survive server restarts.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-[#1E2D45]">
            <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Cached entries: <strong className="text-slate-900 dark:text-slate-100">{historyCount}</strong>
            </span>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={historyCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Investigation History</span>
            </button>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">API Contract & Safety Limits</h3>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
              <dt className="text-slate-500 dark:text-slate-400">Max Documents</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">30 per request</dd>
            </div>
            <div className="p-3 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
              <dt className="text-slate-500 dark:text-slate-400">Max Citations</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">5 distinct IDs</dd>
            </div>
            <div className="p-3 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
              <dt className="text-slate-500 dark:text-slate-400">Max Document Size</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">20,000 chars</dd>
            </div>
            <div className="p-3 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
              <dt className="text-slate-500 dark:text-slate-400">Max Request Body</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">1 MB (UTF-8 bytes)</dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            POST /api/context-war returns strictly {'{ decision, evidence }'}.
          </p>
        </section>
      </div>
    </div>
  );
}
