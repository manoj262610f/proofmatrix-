import { useState } from 'react';
import { ArrowRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { InvestigationResult, GraphNode } from '../../../shared/types.ts';
import { DecisionTag, formatAuthorityLabel, authorityTextClass } from '../ui/DecisionBadge.tsx';
import type { ViewId } from '../Layout.tsx';

interface EvidenceGraphViewProps {
  investigation: InvestigationResult | null;
  onNavigate: (view: ViewId) => void;
}

const TIER_LABELS = [
  'Official Correction',
  'Approved Waiver',
  'Final Policy',
  'Draft / Tentative',
  'Student Record',
  'Rejected / Noise',
];

const EDGE_COLORS: Record<string, string> = {
  supersedes: '#22d3ee',
  overrides_draft: '#3b82f6',
  contradicts: '#f59e0b',
  waives: '#10b981',
  supports: '#60a5fa',
  rejected_by: '#f43f5e',
};

export function EvidenceGraphView({ investigation, onNavigate }: EvidenceGraphViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!investigation) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-12 text-center space-y-4">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Evidence Intelligence Graph</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Run an investigation first to visualize document authority hierarchies, precedence overrides, contradictions, and minimal evidence links.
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

  const { nodes, edges } = investigation.graph;
  const width = 920;
  const rowHeight = 82;
  const activeTiers = Array.from(new Set(nodes.map((n) => n.tier))).sort((a, b) => a - b);
  const height = Math.max(360, activeTiers.length * rowHeight + 80);

  const positions = new Map<string, { x: number; y: number; node: GraphNode }>();
  activeTiers.forEach((tier, rowIndex) => {
    const tierNodes = nodes.filter((n) => n.tier === tier);
    const y = 56 + rowIndex * rowHeight;
    const usableW = width - 260;
    tierNodes.forEach((n, idx) => {
      const x = 190 + ((idx + 0.5) / tierNodes.length) * usableW;
      positions.set(n.id, { x, y, node: n });
    });
  });

  const selectedDoc =
    investigation.parsedDocuments.find((d) => d.id === selectedId) ||
    investigation.parsedDocuments.find((d) => d.id === investigation.evidence[0]) ||
    investigation.parsedDocuments[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Evidence Intelligence
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Interactive authority relationship graph, contradiction detection, and contribution analysis for the active investigation.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <DecisionTag decision={investigation.decision} />
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            [{investigation.evidence.join(', ')}]
          </span>
        </div>
      </div>

      {/* Interactive SVG Graph */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2D45] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Authority Hierarchy Graph</span>
            <div className="flex flex-wrap items-center gap-4 text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-cyan-400" /> Supersedes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-400" /> Waives
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-400" /> Conflicts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-blue-400" /> Evaluated
              </span>
            </div>
          </div>

          <div className="overflow-x-auto bg-slate-50/70 dark:bg-[#090F1D]">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[680px] h-auto" role="img" aria-label="Evidence relationship graph">
              <defs>
                {Object.entries(EDGE_COLORS).map(([type, color]) => (
                  <marker
                    key={type}
                    id={`arrow-${type}`}
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
                  </marker>
                ))}
              </defs>

              {/* Tier Horizontal Lanes */}
              {activeTiers.map((tier, rowIndex) => {
                const y = 56 + rowIndex * rowHeight;
                return (
                  <g key={tier}>
                    <line
                      x1="16"
                      y1={y}
                      x2={width - 16}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeDasharray="3 5"
                    />
                    <text
                      x="20"
                      y={y + 4}
                      className="fill-slate-500 dark:fill-slate-400 text-[11px] font-medium"
                    >
                      {TIER_LABELS[tier]}
                    </text>
                  </g>
                );
              })}

              {/* Edges */}
              {edges.map((edge) => {
                const from = positions.get(edge.source);
                const to = positions.get(edge.target);
                if (!from || !to) return null;
                const color = EDGE_COLORS[edge.type] || '#64748b';
                const midX = (from.x + to.x) / 2;
                const midY = (from.y + to.y) / 2;
                const sameRow = Math.abs(from.y - to.y) < 10;
                const d = sameRow
                  ? `M ${from.x} ${from.y} Q ${midX} ${from.y - 36} ${to.x} ${to.y}`
                  : `M ${from.x} ${from.y + 18} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y - 18}`;
                return (
                  <g key={edge.id}>
                    <title>{`${edge.source} → ${edge.target}: ${edge.label || edge.type}`}</title>
                    <path
                      d={d}
                      fill="none"
                      stroke={color}
                      strokeWidth={edge.type === 'contradicts' ? 2 : 1.5}
                      strokeOpacity={0.85}
                      strokeDasharray={edge.type === 'overrides_draft' ? '4 3' : undefined}
                      markerEnd={`url(#arrow-${edge.type})`}
                    />
                  </g>
                );
              })}

              {/* Nodes */}
              {nodes.map((node) => {
                const pos = positions.get(node.id);
                if (!pos) return null;
                const isSelected = selectedDoc?.id === node.id;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelectedId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x="-44"
                      y="-19"
                      width="88"
                      height="38"
                      rx="6"
                      className={
                        node.inEvidence
                          ? 'fill-blue-600/15 stroke-cyan-500 dark:fill-cyan-500/15 dark:stroke-cyan-400'
                          : isSelected
                          ? 'fill-slate-100 stroke-blue-500 dark:fill-slate-800 dark:stroke-blue-400'
                          : 'fill-white stroke-slate-300 dark:fill-[#0F172A] dark:stroke-[#24324A]'
                      }
                      strokeWidth={node.inEvidence || isSelected ? 2 : 1}
                    />
                    <text
                      textAnchor="middle"
                      y="1"
                      className={`text-[12px] font-mono font-semibold ${
                        node.inEvidence
                          ? 'fill-blue-800 dark:fill-cyan-200'
                          : 'fill-slate-800 dark:fill-slate-200'
                      }`}
                    >
                      {node.id}
                    </text>
                    <text
                      textAnchor="middle"
                      y="13"
                      className="text-[9px] fill-slate-500 dark:fill-slate-400"
                    >
                      {node.inEvidence ? 'CITED' : node.temporalStatus.replace('_', ' ')}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Selected Node Details */}
        <section className="xl:col-span-4 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Document Inspector</h3>
          {selectedDoc ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-base font-semibold text-blue-700 dark:text-cyan-300">
                  {selectedDoc.id}
                </span>
                <span className={`text-xs font-medium ${authorityTextClass(selectedDoc.authority)}`}>
                  {formatAuthorityLabel(selectedDoc.authority)}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <div>Status: <span className="text-slate-800 dark:text-slate-200 font-medium">{selectedDoc.temporalStatus.replace('_', ' ')}</span></div>
                <div>Authority Rank: <span className="font-mono text-slate-800 dark:text-slate-200">{selectedDoc.authorityRank}</span></div>
                {selectedDoc.driveScope && <div>Drive Scope: <span className="text-slate-800 dark:text-slate-200">{selectedDoc.driveScope}</span></div>}
                {selectedDoc.effectiveDate && <div>Effective: <span className="font-mono">{selectedDoc.effectiveDate}</span></div>}
                {selectedDoc.expiryDate && <div>Expires: <span className="font-mono">{selectedDoc.expiryDate}</span></div>}
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 p-3 rounded-md bg-slate-50 dark:bg-[#162033] border border-slate-200 dark:border-[#24324A]">
                {selectedDoc.content}
              </p>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Role: {selectedDoc.roleSummary}
              </div>
              {(() => {
                const connected = edges.filter((e) => e.source === selectedDoc.id || e.target === selectedDoc.id);
                if (connected.length === 0) return null;
                return (
                  <div className="pt-2 border-t border-slate-200 dark:border-[#1E2D45] space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Connected Relationships ({connected.length})
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                      {connected.map((edge) => (
                        <li key={edge.id} className="font-mono">
                          <span className="text-slate-800 dark:text-slate-200">{edge.source}</span>
                          {' → '}
                          <span className="text-slate-800 dark:text-slate-200">{edge.target}</span>
                          <span className="font-sans"> · {edge.label || edge.type.replace('_', ' ')}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
            </div>
          ) : null}

          <div className="pt-4 border-t border-slate-200 dark:border-[#1E2D45] space-y-2">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Traceable Reasoning Steps</h4>
            <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-decimal list-inside">
              {investigation.reasoningSteps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">{step}</li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      {/* Conflicts & Contribution Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Contradiction Detection</h3>
          {investigation.conflicts.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400 py-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>No competing authoritative policy contradictions detected.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {investigation.conflicts.map((c, idx) => (
                <div
                  key={`${c.criterion}-${idx}`}
                  className="p-3 rounded-md border border-slate-200 dark:border-[#24324A] bg-slate-50 dark:bg-[#162033] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{c.label}</span>
                    <span className={c.resolved ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1'}>
                      {!c.resolved && <AlertTriangle className="w-3.5 h-3.5" />}
                      {c.resolved ? 'Resolved' : 'Unresolved'}
                    </span>
                  </div>
                  <div className="font-mono text-slate-600 dark:text-slate-400">
                    Docs: [{c.docIds.join(', ')}] · Values: {c.values.join(' vs ')}
                  </div>
                  {c.resolutionRule && (
                    <div className="text-slate-600 dark:text-slate-300">{c.resolutionRule} (Winner: {c.winnerDocId})</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-[#1E2D45] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2D45]">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Evidence Contribution Analysis</h3>
          </div>
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-[#162033] text-slate-500 dark:text-slate-400 sticky top-0">
                <tr>
                  <th className="text-left font-medium px-4 py-2">Doc ID</th>
                  <th className="text-left font-medium px-3 py-2">Role</th>
                  <th className="text-left font-medium px-3 py-2">Necessity</th>
                  <th className="text-left font-medium px-4 py-2">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2D45]">
                {investigation.contributions.map((c) => (
                  <tr key={c.docId} className={c.necessity === 'required' ? 'bg-blue-50/50 dark:bg-blue-500/[0.06]' : ''}>
                    <td className="px-4 py-2 font-mono font-semibold text-slate-900 dark:text-slate-100">{c.docId}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{c.role.replace('_', ' ')}</td>
                    <td className="px-3 py-2 font-medium">
                      <span
                        className={
                          c.necessity === 'required'
                            ? 'text-blue-700 dark:text-cyan-400'
                            : c.necessity === 'superseded'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {c.necessity}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-400">{c.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
