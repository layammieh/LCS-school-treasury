import { ChevronRight } from 'lucide-react';

export interface FundFigure {
  label: string;
  value: number;
  /** Opens the records behind the figure */
  onOpen?: () => void;
}

interface FundPanelProps {
  name: string;
  headerClass: string;
  onHand: FundFigure;
  figures: FundFigure[];
  loading: boolean;
  /** Loading ended without figures, so show dashes rather than zeros. */
  failed: boolean;
  format: (value: number) => string;
}

/** All of one fund's figures, led by the cash it has on hand. */
export function FundPanel({ name, headerClass, onHand, figures, loading, failed, format }: FundPanelProps) {
  const amount = (value: number, skeleton: string) =>
    loading ? <span className={`block rounded-md bg-current opacity-15 animate-pulse ${skeleton}`} /> : failed ? '—' : format(value);

  return (
    <section aria-label={`${name} fund`} aria-busy={loading} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={onHand.onOpen}
        className={`w-full text-left text-white px-5 py-5 sm:px-6 transition-colors ${headerClass}`}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="text-base font-bold">{name}</span>
          <ChevronRight className="h-4 w-4 opacity-80" aria-hidden="true" />
        </span>
        <span className="block text-sm mt-4 text-white/90">{onHand.label}</span>
        <span className="block text-3xl font-bold tracking-tight tabular-nums mt-1">{amount(onHand.value, 'h-9 w-48')}</span>
      </button>

      <ul className="divide-y divide-gray-100">
        {figures.map(({ label, value, onOpen }) => {
          const content = (
            <>
              <span className="text-sm text-gray-600">{label}</span>
              <span className="flex items-center gap-2 text-gray-900">
                <span className="text-base font-semibold tabular-nums">{amount(value, 'h-5 w-24')}</span>
                <ChevronRight className={`h-4 w-4 text-gray-500 ${onOpen ? '' : 'invisible'}`} aria-hidden="true" />
              </span>
            </>
          );
          const rowClass = 'w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-3 text-left';
          return (
            <li key={label}>
              {onOpen
                ? <button type="button" onClick={onOpen} className={`${rowClass} hover:bg-gray-50 transition-colors`}>{content}</button>
                : <div className={rowClass}>{content}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
