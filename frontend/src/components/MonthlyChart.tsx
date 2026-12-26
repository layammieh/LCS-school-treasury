import { useState } from 'react';
import type { MonthlyData } from '../lib/api';

const SERIES = [
  { key: 'revenue', label: 'Income', color: '#0a8a63' },
  { key: 'expenses', label: 'Expenses', color: '#d9480f' },
] as const;

/** Rounds the top of the scale up so that every gridline is a clean number. */
function niceStep(max: number) {
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map(n => n * power).find(n => n >= rough) ?? 10 * power;
}

const compact = (value: number) =>
  '₱' + value.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });

interface MonthlyChartProps {
  data: MonthlyData[];
  format: (value: number) => string;
}

/** Income and expenses side by side for each month, with exact amounts on hover, focus or tap. */
export function MonthlyChart({ data, format }: MonthlyChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...data.flatMap(d => [d.revenue, d.expenses]));

  if (max <= 0) {
    return <p className="py-16 text-center text-sm text-gray-500">No income or expenses recorded for these months yet.</p>;
  }

  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  return (
    <div>
      <div className="flex gap-5 text-sm text-gray-600 mb-4">
        {SERIES.map(s => (
          <span key={s.key} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: s.color }} aria-hidden="true" />
            {s.label}
          </span>
        ))}
      </div>

      <div className="relative h-56 ml-12 mb-7 mt-2">
        {ticks.map(tick => (
          <div key={tick} className="absolute inset-x-0 border-t border-gray-200" style={{ bottom: `${(tick / top) * 100}%` }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-gray-500 tabular-nums">{compact(tick)}</span>
          </div>
        ))}

        <div className="absolute inset-0 flex" onMouseLeave={() => setActive(null)}>
          {data.map((d, i) => (
            <button
              key={d.month}
              type="button"
              aria-label={`${d.month}: income ${format(d.revenue)}, expenses ${format(d.expenses)}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive(i)}
              className={`relative flex-1 min-w-0 flex items-end justify-center gap-0.5 rounded-t ${active === i ? 'bg-gray-900/5' : ''}`}
            >
              {SERIES.map(s => (
                <span
                  key={s.key}
                  className="w-[30%] max-w-5 rounded-t"
                  style={{ height: `${(d[s.key] / top) * 100}%`, backgroundColor: s.color }}
                />
              ))}
              <span className="absolute top-full mt-2 text-xs text-gray-600">
                <span className="sm:hidden">{d.month[0]}</span>
                <span className="hidden sm:inline">{d.month}</span>
              </span>
            </button>
          ))}
        </div>

        {active !== null && data[active] && (
          <div
            className="absolute top-0 z-10 pointer-events-none bg-white border border-gray-200 rounded-lg shadow-lg px-3 py-2 text-xs text-gray-600 whitespace-nowrap"
            style={active < data.length / 2
              ? { left: `${((active + 1) / data.length) * 100}%` }
              : { right: `${(1 - active / data.length) * 100}%` }}
          >
            <p className="font-semibold text-gray-900 mb-1">{data[active].month}</p>
            {SERIES.map(s => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: s.color }} />
                {s.label}
                <span className="ml-auto pl-3 font-semibold text-gray-900 tabular-nums">{format(data[active][s.key])}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer w-fit text-primary font-medium">Show as a table</summary>
        <table className="w-full mt-3 tabular-nums">
          <thead className="text-gray-600 border-b border-gray-200">
            <tr>
              <th className="py-2 text-left font-medium">Month</th>
              <th className="py-2 text-right font-medium">Income</th>
              <th className="py-2 text-right font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.map(d => (
              <tr key={d.month}>
                <td className="py-2">{d.month}</td>
                <td className="py-2 text-right">{format(d.revenue)}</td>
                <td className="py-2 text-right">{format(d.expenses)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
