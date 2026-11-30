import Icon from './Icon.jsx';

const ICON_TONE = {
  primary: 'text-light-primary',
  tertiary: 'text-light-tertiary',
  success: 'text-success',
  warning: 'text-warning',
};

/** KPI card from the Stitch dashboard. `dark` renders the navy "metric" variant. */
export default function Kpi({ label, value, sub, icon, tone = 'primary', valueTone, dark = false }) {
  if (dark) {
    return (
      <article className="bg-navy text-on-navy border border-navy-border rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-md text-teal-accent">{label}</span>
          <Icon name={icon} size={20} className="text-teal-accent" />
        </div>
        <span className="font-headline text-headline-lg text-on-navy tabular-nums">{value}</span>
        <span className="font-body text-body-md text-on-navy-muted">{sub}</span>
      </article>
    );
  }
  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface-variant">{label}</span>
        <Icon name={icon} size={20} className={ICON_TONE[tone]} />
      </div>
      <span className={`font-headline text-headline-lg tabular-nums ${valueTone || 'text-light-primary'}`}>{value}</span>
      <span className="font-body text-body-md text-light-on-surface-variant">{sub}</span>
    </article>
  );
}
