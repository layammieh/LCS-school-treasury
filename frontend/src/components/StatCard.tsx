interface StatCardProps {
  label: string;
  value: string | number;
  loading?: boolean;
  /** Tailwind background class for the small marker beside the label */
  dot?: string;
}

/** A single summary figure: one line on phones, stacked on wider screens. */
export function StatCard({ label, value, loading = false, dot = 'bg-primary' }: StatCardProps) {
  return (
    <div className="bg-white px-4 py-3.5 sm:p-5 rounded-xl border border-gray-200 shadow-sm flex sm:flex-col items-center sm:items-start justify-between gap-x-4 gap-y-2">
      <span className="flex items-center gap-2 text-sm font-medium text-gray-600">
        <span className={`h-2 w-2 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
        {label}
      </span>
      {loading ? (
        <span className="h-7 w-28 rounded-md bg-gray-200 animate-pulse" role="status" aria-label={`Loading ${label}`} />
      ) : (
        <p className="text-lg sm:text-2xl font-bold text-gray-900 tracking-tight tabular-nums whitespace-nowrap">{value}</p>
      )}
    </div>
  );
}
