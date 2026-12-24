'use client';
import { AlertCircle, CheckCircle2, Layers } from 'lucide-react';
import { type ReactNode } from 'react';
export function Panel({
  title,
  description,
  action,
  children,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={
        'panel bg-(--surface) border border-solid border-(--border) min-w-0 overflow-hidden [&_h2]:leading-section [&>.panel-header]:px-0 [&>.footnote]:px-0 [&>.allocation-summary]:px-0 [&>.allocation-legend]:px-0 [&>.allocation-list]:px-0 [&>.table-toolbar]:px-0 [&>.inline-form]:px-0 [&>.preview-stats]:px-0 [&>.panel-actions]:px-0 [&>.setting-row]:px-0 [&>.health]:px-0 [&>.member-list>div]:px-0 [&>.allocation-strip]:mx-0 [&>.upload-zone]:mx-0 [&>.health-grid]:min-w-0 [&>.health-grid_.health]:min-w-0 [&>.health-grid_.health:first-child]:pl-0 [&>.health-grid_.health:last-child]:pr-0 [&>.preview-stats]:flex-wrap [&>.panel-actions:last-child]:pb-0 [&>.inline-form:last-child]:pb-0 [&>.allocation-list:last-child]:pb-0 [&>.allocation-legend:last-child]:pb-0 [&>.footnote:last-child]:pb-0 [&>.setting-row:last-child]:pb-0 [&>.member-list>div:last-child]:pb-0 [&>.error]:my-3 [&>.error]:[overflow-wrap:anywhere] max-tablet:[&>.health-grid_.health]:px-0 max-mobile:[&>.setting-row]:gap-2.5 max-mobile:[&>.setting-row>div]:min-w-0 max-mobile:[&>.setting-row>div]:flex-1 max-mobile:[&>.setting-row>.secondary]:ml-8.25 [--panel-padding:var(--spacing-panel)] p-(--panel-padding) rounded-panel-lg shadow-(--shadow) [&_h2]:text-xl [&_h2]:tracking-section [&_h2]:font-bold max-laptop:[--panel-padding:var(--spacing-panel-laptop)] max-mobile:[--panel-padding:var(--spacing-panel-mobile)] max-mobile:rounded-panel max-mobile:[&_h2]:text-heading-sm [&>.error]:mx-0 ' +
        className
      }
    >
      <div
        className={
          'panel-header flex justify-between gap-3 [&_p]:text-(--sub) [&_p]:leading-description max-mobile:[&_.secondary]:py-1.75 max-mobile:[&_.secondary]:px-2.25 [&>div]:min-w-0 [&>button]:shrink-0 pt-0 pb-4.5 px-0 items-start [&_p]:text-xs [&_p]:mt-1.25 max-mobile:flex-wrap max-mobile:gap-2.75 max-mobile:[&_.secondary]:text-xs max-mobile:[&_.secondary]:min-h-10'
        }
      >
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div
      className={
        'empty flex items-center justify-center flex-col gap-3 text-center text-(--sub) min-h-47.5 py-7.5 px-5 [&_svg]:text-(--muted) [&_p]:text-sm'
      }
    >
      <Layers size={25} />
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label
      className={
        'field flex flex-col gap-1.75 min-w-0 [&_input]:w-full [&_input]:h-11 [&_select]:w-full [&_select]:h-11 max-mobile:[&_input]:min-w-0 max-mobile:[&_input]:text-lg max-mobile:[&_select]:min-w-0 max-mobile:[&_select]:text-lg [&_span]:text-sm [&_span]:font-semibold [&_span]:text-(--ink) [&>label]:text-sm [&>label]:font-semibold [&>label]:text-(--ink)'
      }
    >
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Status({
  text,
  tone = 'neutral',
}: {
  text: string;
  tone?: 'neutral' | 'good' | 'warn';
}) {
  return (
    <span
      className={
        'status inline-flex items-center gap-1.5 text-label font-semibold text-(--sub) bg-(--surface2) border border-solid border-(--border) [&.good]:text-(--positive) [&.good]:bg-(--soft-green) [&.good]:border-transparent [&.warn]:text-(--accent-ink) [&.warn]:bg-(--accent) [&.warn]:border-transparent rounded-card-lg py-1.25 px-2.25 ' +
        tone
      }
    >
      {tone === 'good' && (
        <span
          className={
            'status-dot inline-block rounded-circle shrink-0 [background:#18b786] w-1.5 h-1.5'
          }
        />
      )}
      {text}
    </span>
  );
}
export function Metric({
  label,
  value,
  note,
  tone = 'normal',
  hero = false,
}: {
  label: string;
  value: string;
  note?: ReactNode;
  tone?: 'normal' | 'positive' | 'negative';
  hero?: boolean;
}) {
  return (
    <div
      className={
        'metric border border-solid border-(--border) bg-(--surface) shadow-(--shadow) min-w-0 flex flex-col gap-2.5 min-h-28.75 [&>strong]:text-metric [&>strong]:font-bold [&>strong]:leading-summary [&>strong]:tracking-title [&>strong]:tabular-nums [&>strong]:[overflow-wrap:anywhere] max-mobile:min-h-26.25 max-mobile:gap-2 max-mobile:[&>strong]:text-title-sm rounded-panel p-5.5 [&.metric-hero]:border-0 [&.metric-hero]:border-none [&.metric-hero]:border-current [&.metric-hero]:bg-(--balance) [&.metric-hero]:text-(--balance-ink) [&.metric-hero_.metric-label]:text-(--balance-ink) [&.metric-hero_.metric-note]:text-(--balance-ink) [&.metric-hero>.positive]:text-[#087b58]! [&.metric-hero>.negative]:text-[#9f3546]! ' +
        (hero ? "metric-hero [:root[data-theme='dark']_&>.positive]:text-[#65dfb9]!" : '')
      }
    >
      <span className={'metric-label text-sm text-(--sub) font-medium'}>{label}</span>
      <strong
        className={
          tone === 'positive'
            ? 'positive text-(--positive)!'
            : tone === 'negative'
              ? 'negative text-(--negative)!'
              : ''
        }
      >
        {value}
      </strong>
      {note && (
        <div
          className={
            'metric-note flex gap-1.75 items-center text-xs text-(--sub) min-h-4.75 flex-wrap max-mobile:gap-1.25'
          }
        >
          {note}
        </div>
      )}
    </div>
  );
}
export function Health({
  good,
  title,
  description,
}: {
  good: boolean;
  title: string;
  description: string;
}) {
  return (
    <div
      className={
        'health flex items-start gap-3 py-4.5 px-5 border-t [border-top-style:solid] border-t-(--border-light) [&_b]:block [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:leading-normal [&_b]:text-base [&_p]:text-xs'
      }
    >
      <div
        className={
          good
            ? 'health-icon okay w-9.5 h-9.5 grid place-items-center shrink-0 [&.okay]:text-(--positive) [&.okay]:bg-(--soft-green) [&.attention]:text-(--accent-ink) [&.attention]:bg-(--accent) rounded-card-lg'
            : 'health-icon attention w-9.5 h-9.5 grid place-items-center shrink-0 [&.okay]:text-(--positive) [&.okay]:bg-(--soft-green) [&.attention]:text-(--accent-ink) [&.attention]:bg-(--accent) rounded-card-lg'
        }
      >
        {good ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}
      </div>
      <div>
        <b>{title}</b>
        <p>{description}</p>
      </div>
    </div>
  );
}
