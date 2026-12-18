interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Original PROOFMATRIX AI geometric emblem: structured evidence-matrix nodes
 * combined with a decisive verification check. Adapts cleanly to light and dark surfaces.
 */
export function BrandMark({ size = 28, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="8"
        className="fill-slate-900 dark:fill-[#0B1221] stroke-blue-600 dark:stroke-blue-500"
        strokeWidth="2"
      />
      <path
        d="M11 11H29M11 29H29M11 11V29"
        className="stroke-slate-700 dark:stroke-slate-700"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx="11" cy="11" r="2" className="fill-blue-500" />
      <circle cx="29" cy="11" r="2" className="fill-cyan-400" />
      <circle cx="11" cy="29" r="2" className="fill-blue-400" />
      <circle cx="29" cy="29" r="2" className="fill-blue-600" />
      <path
        d="M13.5 21L18.5 26L28.5 14"
        className="stroke-cyan-400"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface BrandLogoProps {
  collapsed?: boolean;
  showTagline?: boolean;
  size?: number;
}

export function BrandLogo({ collapsed = false, showTagline = false, size = 30 }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandMark size={size} />
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="font-display font-bold tracking-tight text-[15px] text-slate-900 dark:text-slate-50">
              PROOFMATRIX
            </span>
            <span className="font-mono text-[10px] font-semibold tracking-wider text-blue-600 dark:text-cyan-400 uppercase">
              AI
            </span>
          </div>
          {showTagline && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
              Evidence. Intelligence. Decisions.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
