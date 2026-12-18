import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  SearchCheck,
  Network,
  CalendarClock,
  Sparkles,
  GitCompareArrows,
  ShieldAlert,
  Activity,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { BrandLogo } from './ui/BrandLogo.tsx';
import type { AiStatusResponse, HealthResponse } from '../../shared/types.ts';

export type ViewId =
  | 'command-center'
  | 'investigations'
  | 'evidence-intelligence'
  | 'policy-intelligence'
  | 'ai-analysis'
  | 'counterfactual'
  | 'adversarial-security'
  | 'reliability-testing'
  | 'settings';

export const NAV_ITEMS: Array<{
  id: ViewId;
  label: string;
  description: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'command-center',
    label: 'Command Center',
    description: 'Live system status, investigations, and executed verification summaries.',
    icon: LayoutDashboard,
  },
  {
    id: 'investigations',
    label: 'Investigations',
    description: 'Evaluate eligibility questions against up to 30 placement records.',
    icon: SearchCheck,
  },
  {
    id: 'evidence-intelligence',
    label: 'Evidence Intelligence',
    description: 'Inspect document authority graph, relationships, and traceability.',
    icon: Network,
  },
  {
    id: 'policy-intelligence',
    label: 'Policy Intelligence',
    description: 'Review active rules, superseded policies, conflicts, and waivers.',
    icon: CalendarClock,
  },
  {
    id: 'ai-analysis',
    label: 'AI Analysis',
    description: 'Advisory Gemini document intelligence grounded in deterministic decisions.',
    icon: Sparkles,
  },
  {
    id: 'counterfactual',
    label: 'Counterfactual Analysis',
    description: 'Modify facts or policies and recompute real decision deltas.',
    icon: GitCompareArrows,
  },
  {
    id: 'adversarial-security',
    label: 'Adversarial Security',
    description: 'Execute independent attack vectors and inspect pass/fail outcomes.',
    icon: ShieldAlert,
  },
  {
    id: 'reliability-testing',
    label: 'Reliability and Testing',
    description: 'Canonical benchmarks, seeded perturbations, and custom test runner.',
    icon: Activity,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Theme preferences, API/AI status, data retention, and build info.',
    icon: Settings,
  },
];

interface LayoutProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  health: HealthResponse | null;
  healthError: string | null;
  aiStatus: AiStatusResponse | null;
  onNewInvestigation: () => void;
  children: ReactNode;
}

export function Layout({
  activeView,
  onSelectView,
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  health,
  healthError,
  aiStatus,
  onNewInvestigation,
  children,
}: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  const handleNavClick = (id: ViewId) => {
    onSelectView(id);
    setMobileMenuOpen(false);
  };

  const renderStatusBlock = (collapsed: boolean) => {
    if (collapsed) {
      return (
        <div className="flex flex-col items-center gap-2">
          <span
            title={health ? 'API connected' : healthError ? `API error: ${healthError}` : 'Checking API...'}
            className="text-slate-400"
          >
            {health ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : healthError ? (
              <AlertCircle className="w-4 h-4 text-rose-500" />
            ) : (
              <Activity className="w-4 h-4 text-slate-400" />
            )}
          </span>
        </div>
      );
    }

    return (
      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">API</span>
          {health ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Connected
            </span>
          ) : healthError ? (
            <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-3.5 h-3.5" />
              Unavailable
            </span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">Checking...</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500 dark:text-slate-400">AI Layer</span>
          {aiStatus?.configured ? (
            <span className="font-medium text-blue-700 dark:text-cyan-400 truncate max-w-[125px]" title={aiStatus.model || ''}>
              Configured
            </span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">Not configured</span>
          )}
        </div>
        <div className="pt-1 border-t border-slate-200 dark:border-[#1E2D45] text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          v{health?.version || '2.0.0'} · Max 30 docs
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#090F1D] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0E1628] sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-64'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-200 dark:border-[#1E2D45] ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <BrandLogo collapsed={sidebarCollapsed} showTagline={!sidebarCollapsed} size={28} />
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#162033] cursor-pointer"
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center rounded-md text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  sidebarCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2'
                } ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-500/12 text-blue-700 dark:text-cyan-300 border border-blue-200/80 dark:border-blue-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#162033] hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-slate-200 dark:border-[#1E2D45] space-y-3">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="w-full flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#162033] cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}
          {renderStatusBlock(sidebarCollapsed)}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white dark:bg-[#0E1628] border-r border-slate-200 dark:border-[#1E2D45] flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-[#1E2D45]">
              <BrandLogo size={26} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.id === activeView;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-500/12 text-blue-700 dark:text-cyan-300 border border-blue-200/80 dark:border-blue-500/25'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#162033] border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-[#1E2D45]">
              {renderStatusBlock(false)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-[#1E2D45] bg-white/95 dark:bg-[#0E1628]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162033]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap font-medium">
                  PROOFMATRIX AI
                </span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                  /
                </span>
                <h1 className="font-display font-semibold text-slate-900 dark:text-slate-50 truncate whitespace-nowrap">
                  {currentNav.label}
                </h1>
              </div>
              <p className="hidden md:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {currentNav.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onNewInvestigation}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">New Investigation</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
