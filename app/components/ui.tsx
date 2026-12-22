'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  Layers,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { type Holding, type Entry, kindLabel, kinds, money, qty, pct } from '../../lib/model';
export const palette = [
  '#284b63',
  '#52899b',
  '#1c927d',
  '#d6a252',
  '#8c79b8',
  '#708da0',
  '#d77e78',
  '#a7b2bb',
];
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const fmtMoney = (v: number | null, privacy: boolean, decimals = false) =>
  privacy ? '₹ •••••' : money(v, !decimals);
export const fmtQty = (v: number, privacy: boolean) => (privacy ? '•••' : qty(v));
export const fmtPct = (v: number | null, privacy: boolean) => (privacy ? '•••%' : pct(v));
export function download(name: string, body: string, mime = 'text/csv') {
  const url = URL.createObjectURL(new Blob([body], { type: mime })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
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
export function HoldingTable({
  holdings,
  privacy,
  name,
  onSelect,
  compact = false,
  onAdd,
}: {
  holdings: Holding[];
  privacy: boolean;
  name: (id: string) => string;
  onSelect: (key: string) => void;
  compact?: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Holding</th>
            {!compact && (
              <>
                <th>Owner / account</th>
                <th className="num">Units</th>
                <th className="num">Avg. cost</th>
                <th className="num">Price / NAV</th>
              </>
            )}
            <th className="num">Market value</th>
            <th className="num">Unrealized P&L</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => (
            <tr key={h.key} className="clickable" onClick={() => onSelect(h.key)}>
              <td>
                <button
                  className="asset-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(h.key);
                  }}
                >
                  <span
                    className="asset-icon"
                    style={{
                      color: palette[kinds.indexOf(h.kind)],
                      background: palette[kinds.indexOf(h.kind)] + '18',
                    }}
                  >
                    {h.symbol.replace(/[^a-zA-Z]/g, '').slice(0, 2) || 'AS'}
                  </span>
                  <span>
                    <b>{h.name}</b>
                    <small>
                      {kindLabel[h.kind]} · {h.symbol}
                    </small>
                  </span>
                </button>
              </td>
              {!compact && (
                <>
                  <td>
                    {name(h.member)}
                    <small>{h.account}</small>
                  </td>
                  <td className="num">{fmtQty(h.units, privacy)}</td>
                  <td className="num">{fmtMoney(h.cost / h.units, privacy, true)}</td>
                  <td className="num">{fmtMoney(h.price, privacy, true)}</td>
                </>
              )}
              <td className="num strong">{fmtMoney(h.value, privacy)}</td>
              <td
                className={'num ' + (h.gain === null ? '' : h.gain >= 0 ? 'positive' : 'negative')}
              >
                {fmtMoney(h.gain, privacy)}
                <small>
                  {h.gain === null
                    ? 'Missing quote'
                    : fmtPct(h.cost ? (h.gain / h.cost) * 100 : null, privacy)}
                </small>
              </td>
              <td>
                <ChevronRight size={15} className="muted" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!holdings.length && (
        <Empty
          text="No holdings match this selection."
          action={
            <button className="secondary" onClick={onAdd}>
              Add transaction
            </button>
          }
        />
      )}
    </div>
  );
}
export function EventTable({
  entries,
  privacy,
  name,
  reverse,
}: {
  entries: Entry[];
  privacy: boolean;
  name: (id: string) => string;
  reverse?: (id: string) => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Holding</th>
            <th>Event</th>
            <th>Owner</th>
            <th className="num">Amount</th>
            {reverse && <th />}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{e.date}</td>
              <td>
                <b>{e.name}</b>
                <small>{e.account}</small>
              </td>
              <td>
                <Status
                  text={e.type.replaceAll('_', ' ')}
                  tone={
                    ['BUY', 'CONTRIBUTION', 'DIVIDEND', 'INTEREST'].includes(e.type)
                      ? 'good'
                      : 'neutral'
                  }
                />
              </td>
              <td>{name(e.member)}</td>
              <td className="num">{fmtMoney(e.amount, privacy)}</td>
              {reverse && (
                <td>
                  <button className="text-button" onClick={() => reverse(e.id)}>
                    Reverse
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!entries.length && <Empty text="No transactions in this view." />}
    </div>
  );
}
export function Trend({ value, privacy }: { value: number | null; privacy: boolean }) {
  return (
    <span className={'trend ' + ((value ?? 0) >= 0 ? 'positive' : 'negative')}>
      {(value ?? 0) >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{' '}
      {fmtPct(value, privacy)}
    </span>
  );
}
export type ChartPoint = { date: string; value: number };
export function ValueChart({
  points,
  privacy,
  dark,
}: {
  points: ChartPoint[];
  privacy: boolean;
  dark: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const parent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = canvas.current,
      el = parent.current;
    if (!c || !el || points.length < 2) return;
    const draw = () => {
      const width = el.clientWidth,
        height = 224,
        dpr = window.devicePixelRatio || 1;
      c.width = width * dpr;
      c.height = height * dpr;
      c.style.width = width + 'px';
      c.style.height = height + 'px';
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const left = privacy ? 66 : 92,
        right = 14,
        top = 12,
        bottom = 32,
        plotW = Math.max(10, width - left - right),
        plotH = height - top - bottom;
      const max = Math.max(...points.map((p) => p.value), 1) * 1.06;
      ctx.font = '11px Arial';
      ctx.textAlign = 'right';
      ctx.fillStyle = dark ? '#aab5c3' : '#758493';
      ctx.strokeStyle = dark ? '#354451' : '#e6ebef';
      ctx.setLineDash([4, 4]);
      for (let i = 0; i <= 4; i++) {
        let y = top + (plotH * i) / 4;
        ctx.fillText(fmtMoney(max * (1 - i / 4), privacy), left - 10, y + 4);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const first = Date.parse(points[0].date),
        span = Math.max(1, Date.parse(points.at(-1)!.date) - first);
      const xy = (p: ChartPoint) => [
        left + ((Date.parse(p.date) - first) / span) * plotW,
        top + plotH - (p.value / max) * plotH,
      ];
      const gradient = ctx.createLinearGradient(0, top, 0, height - bottom);
      gradient.addColorStop(0, 'rgba(28,146,125,.29)');
      gradient.addColorStop(1, 'rgba(28,146,125,.015)');
      ctx.beginPath();
      const [sx, sy] = xy(points[0]);
      ctx.moveTo(sx, height - bottom);
      ctx.lineTo(sx, sy);
      for (const p of points.slice(1)) {
        const [x, y] = xy(p);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width - right, height - bottom);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (const p of points.slice(1)) {
        const [x, y] = xy(p);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#1c927d';
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.stroke();
      const [lx, ly] = xy(points.at(-1)!);
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#1c927d';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = dark ? '#192530' : 'white';
      ctx.stroke();
      ctx.font = '11px Arial';
      ctx.fillStyle = dark ? '#aab5c3' : '#758493';
      ctx.textAlign = 'center';
      for (let i = 0; i <= 4; i++) {
        const date = new Date(first + (span * i) / 4);
        ctx.fillText(
          date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
          left + (plotW * i) / 4,
          height - 7,
        );
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [points, privacy, dark]);
  return (
    <div ref={parent} className="chart-canvas">
      {points.length > 1 ? (
        <canvas ref={canvas} role="img" aria-label="Historical marked portfolio value chart" />
      ) : (
        <Empty text="Record holdings and dated valuations to see portfolio history." />
      )}
    </div>
  );
}
