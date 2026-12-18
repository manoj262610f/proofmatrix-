export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function DonutChart({ segments, centerLabel, centerValue }: { segments: DonutSegment[]; centerLabel: string; centerValue: string | number }) {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 56;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90" role="img" aria-label="Distribution chart">
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            className="stroke-slate-200 dark:stroke-slate-800"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments.map((seg) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const currentOffset = offset;
              offset += dash;
              if (seg.value === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-currentOffset}
                  strokeLinecap="butt"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {centerValue}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={seg.label} className="flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} aria-hidden="true" />
                <span className="text-slate-700 dark:text-slate-300 truncate">{seg.label}</span>
              </div>
              <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                <span className="text-slate-900 dark:text-slate-100 font-medium">{seg.value}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 w-9 text-right">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface BarDatum {
  label: string;
  passed: number;
  total: number;
  color?: string;
}

export function HorizontalPassBars({ data }: { data: BarDatum[] }) {
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const rate = item.total > 0 ? Math.round((item.passed / item.total) * 1000) / 10 : 0;
        const barColor =
          item.color ?? (rate >= 100 ? '#10b981' : rate >= 80 ? '#3b82f6' : '#f59e0b');
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-700 dark:text-slate-300 truncate">{item.label}</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                {item.passed}/{item.total} ({rate}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-sm bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{ width: `${Math.max(2, rate)}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
