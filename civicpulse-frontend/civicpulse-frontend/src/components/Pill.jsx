const TONES = {
  error: 'bg-light-error-container text-light-on-error-container',
  warning: 'bg-warning-container text-on-warning-container',
  success: 'bg-success-container text-on-success-container',
  info: 'bg-light-tertiary-container text-light-on-tertiary-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
  teal: 'bg-teal-accent/20 text-teal-accent',
};

export default function Pill({ tone = 'neutral', mono = false, children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full whitespace-nowrap ${
        mono ? 'font-mono text-mono-sm tabular-nums' : 'font-label text-label-sm'
      } ${TONES[tone] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  );
}
