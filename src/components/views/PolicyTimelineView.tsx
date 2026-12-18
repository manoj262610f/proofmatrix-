import { useState } from 'react';
import { ArrowRight, Calendar, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { InvestigationResult } from '../../../shared/types.ts';
import { formatAuthorityLabel, authorityTextClass } from '../ui/DecisionBadge.tsx';
import type { ViewId } from '../Layout.tsx';

interface PolicyTimelineViewProps {
  investigation: InvestigationResult | null;
  onNavigate: (view: ViewId) => void;
}

type TimelineFilter = 'all' | 'active' | 'superseded' | 'expired' | 'future_effective' | 'draft' | 'waiver';

export function PolicyTimelineView({ investigation, onNavigate }: PolicyTimelineViewProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  if (!investigation) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-12 text-center space-y-4">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Policy Intelligence</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Run an investigation first to inspect draft vs. final policies, official corrections, effective/expiry dates, approved waivers, superseded rules, and active conflicts.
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

  const unresolvedConflicts = investigation.conflicts.filter((c) => !c.resolved);
  const resolvedOverrides = investigation.conflicts.filter((c) => c.resolved);

  const entries = investigation.timeline.filter((e) => {
    if (filter === 'all') return true;
    if (filter === 'active') return e.temporalStatus === 'active' || e.temporalStatus === 'undated_active';
    if (filter === 'draft') return e.authority === 'draft_policy' || e.authority === 'tentative_notice';
    if (filter === 'waiver') return e.authority === 'approved_waiver';
    return e.temporalStatus === filter;
  });

  const tabs: Array<{ id: TimelineFilter; label: string }> = [
    { id: 'all', label: 'All Records' },
    { id: 'active', label: 'Applicable' },
    { id: 'superseded', label: 'Superseded' },
    { id: 'expired', label: 'Expired' },
    { id: 'future_effective', label: 'Future' },
    { id: 'draft', label: 'Drafts' },
    { id: 'waiver', label: 'Waivers' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Policy Intelligence
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Reference date:{' '}
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {investigation.evaluationDate}
            </span>
            . Clearly distinguishes true unresolved conflicts from policies superseded by higher authority.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded whitespace-nowrap cursor-pointer transition-colors ${
                filter === tab.id
                  ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit Distinction: Unresolved Policy Conflicts vs. Superseded Precedence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Unresolved Equal-Authority Conflicts
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {unresolvedConflicts.length}
            </span>
          </div>
          {unresolvedConflicts.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 py-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>No unresolved policy conflicts remain in the active rule set.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {unresolvedConflicts.map((c, idx) => (
                <div
                  key={`${c.criterion}-${idx}`}
                  className="p-3 rounded-md border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/10 text-xs space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{c.label}</span>
                  </div>
                  <div className="font-mono text-slate-700 dark:text-slate-200">
                    Docs: [{c.docIds.join(', ')}] · Values: {c.values.join(' vs ')}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Equal authority with no valid supersession rule. Returns <code className="font-mono">insufficient_info</code>.
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Superseded / Precedence-Resolved Rules
            </h3>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {resolvedOverrides.length}
            </span>
          </div>
          {resolvedOverrides.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-1">
              No higher-authority precedence overrides were needed for this investigation.
            </p>
          ) : (
            <div className="space-y-2.5">
              {resolvedOverrides.map((c, idx) => (
                <div
                  key={`${c.criterion}-${idx}`}
                  className="p-3 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-xs space-y-1"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{c.label}</div>
                  <div className="font-mono text-slate-700 dark:text-slate-200">
                    Winner: <span className="text-blue-700 dark:text-cyan-300 font-semibold">{c.winnerDocId}</span> · Superseded: [{c.loserDocIds.join(', ')}]
                  </div>
                  {c.resolutionRule && (
                    <div className="text-slate-600 dark:text-slate-300">{c.resolutionRule}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Chronological Timeline List */}
      {entries.length === 0 ? (
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No policy records match this filter.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] divide-y divide-slate-100 dark:divide-[#1E2D45]">
          {entries.map((entry) => (
            <div
              key={entry.docId}
              className={`p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 ${
                entry.inEvidence ? 'bg-blue-50/50 dark:bg-blue-500/[0.06]' : ''
              }`}
            >
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="font-mono font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {entry.docId}
                  </span>
                  <span className={`font-medium ${authorityTextClass(entry.authority)}`}>
                    {formatAuthorityLabel(entry.authority)}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="text-slate-600 dark:text-slate-400 capitalize">
                    {entry.temporalStatus.replace('_', ' ')}
                  </span>
                  {entry.inEvidence && (
                    <>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-blue-700 dark:text-cyan-400 font-medium">Applied in verdict</span>
                    </>
                  )}
                </div>

                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{entry.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-400">{entry.summary}</p>
                {entry.supersededByIds.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Superseded / overridden by: <span className="font-mono">{entry.supersededByIds.join(', ')}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Issued: {entry.issuedDate || 'Undated'}
                </span>
                <span>Effective: {entry.effectiveDate || 'Immediate'}</span>
                <span>Expires: {entry.expiryDate || 'Open-ended'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
