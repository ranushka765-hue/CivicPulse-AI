import Icon from './Icon.jsx';

/** Consistent loading / error / empty rendering. Renders children only when there is real data. */
export default function DataState({ loading, error, empty, emptyText = 'No data to show.', onRetry, rows = 3, children }) {
  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-sm" role="status" aria-live="polite">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="cp-skeleton h-10 w-full" />
        ))}
        <span className="sr-only">Loading…</span>
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex items-start gap-gutter-sm p-gutter-md rounded-md bg-light-error-container text-light-on-error-container" role="alert">
        <Icon name="error" size={20} className="mt-0.5" />
        <div className="flex-1 flex flex-col gap-1">
          <span className="font-title text-title-md">Could not load data</span>
          <span className="font-body text-body-md">{error.message}</span>
        </div>
        {onRetry && (
          <button type="button" onClick={onRetry} className="shrink-0 px-3 py-1.5 rounded border border-current font-label text-label-md hover:bg-white/40">
            Retry
          </button>
        )}
      </div>
    );
  }
  if (empty) {
    return (
      <div className="flex items-center gap-gutter-sm p-gutter-md rounded-md bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant">
        <Icon name="inbox" size={20} />
        <span className="font-body text-body-md">{emptyText}</span>
      </div>
    );
  }
  return children;
}
