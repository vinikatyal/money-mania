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
    <section className={'panel ' + className}>
      <div className="panel-header">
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
    <div className="empty">
      <Layers size={25} />
      <p>{text}</p>
      {action}
    </div>
  );
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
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
    <span className={'status ' + tone}>
      {tone === 'good' && <span className="status-dot" />}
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
    <div className={'metric ' + (hero ? 'metric-hero' : '')}>
      <span className="metric-label">{label}</span>
      <strong className={tone}>{value}</strong>
      {note && <div className="metric-note">{note}</div>}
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
    <div className="health">
      <div className={good ? 'health-icon okay' : 'health-icon attention'}>
        {good ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}
      </div>
      <div>
        <b>{title}</b>
        <p>{description}</p>
      </div>
    </div>
  );
}
