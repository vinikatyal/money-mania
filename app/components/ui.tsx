'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
  '#497851',
  '#6d9fd9',
  '#b394ce',
  '#dc9c67',
  '#9aba66',
  '#488d91',
  '#d18f81',
  '#a6a99c',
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
  onAdd?: () => void;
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
                    <b title={h.name}>{h.name}</b>
                    <small>
                      {kindLabel[h.kind]} · {h.symbol}
                      {h.statementDate ? ' · Statement balance' : ''}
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
                  <td className="num">
                    {fmtMoney(h.cost === null ? null : h.cost / h.units, privacy, true)}
                  </td>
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
                    ? h.cost === null
                      ? 'Unknown cost'
                      : 'Missing quote'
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
            onAdd ? (
              <button className="secondary" onClick={onAdd}>
                Add transaction
              </button>
            ) : undefined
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
const formatChartDate = (date: string, short = false) =>
  new Date(date + 'T00:00:00Z').toLocaleDateString('en-IN', {
    day: short ? undefined : 'numeric',
    month: 'short',
    year: short ? '2-digit' : 'numeric',
    timeZone: 'UTC',
  });
function axisMoney(value: number, privacy: boolean) {
  if (privacy) return '₹ •••';
  if (value >= 1e7)
    return '₹' + (value / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'Cr';
  if (value >= 1e5)
    return '₹' + (value / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'L';
  if (value >= 1000)
    return '₹' + (value / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + 'k';
  return money(value, true);
}
export function ValueChart({
  points,
  privacy,
  dark,
  hero = false,
}: {
  points: ChartPoint[];
  privacy: boolean;
  dark: boolean;
  hero?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    parent = useRef<HTMLDivElement>(null);
  const coords = useRef<{ x: number; y: number }[]>([]);
  const [active, setActive] = useState<number | null>(null),
    [tooltip, setTooltip] = useState<{ left: number; top: number } | null>(null);
  const point = active === null ? null : points[active];
  useEffect(() => {
    setActive(null);
  }, [points]);
  useEffect(() => {
    const c = canvas.current,
      el = parent.current;
    if (!c || !el || points.length < 2) return;
    const draw = () => {
      const width = el.clientWidth,
        height = el.clientHeight || 238,
        dpr = window.devicePixelRatio || 1;
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      const left = 63,
        right = 18,
        top = 15,
        bottom = 31,
        plotW = Math.max(10, width - left - right),
        plotH = height - top - bottom;
      const high = Math.max(...points.map((p) => p.value), 1),
        target = high / 4,
        step = 10 ** Math.floor(Math.log10(target)),
        nice = [1, 2, 2.5, 5, 10].find((v) => v * step >= target)! * step,
        max = Math.ceil(high / nice) * nice;
      const tickCount = Math.round(max / nice),
        line = hero ? '#b3e7a9' : dark ? '#bde99a' : '#458052',
        label = hero ? '#c4dfca' : dark ? '#a9bbae' : '#596660',
        grid = hero ? 'rgba(210,240,218,0.19)' : dark ? '#394b40' : '#e1e8df';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = label;
      ctx.strokeStyle = grid;
      ctx.setLineDash([3, 4]);
      for (let i = 0; i <= tickCount; i++) {
        const y = top + (plotH * i) / tickCount;
        ctx.fillText(axisMoney(max - i * nice, privacy), left - 9, y + 4);
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(width - right, y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const first = Date.parse(points[0].date),
        span = Math.max(1, Date.parse(points.at(-1)!.date) - first);
      coords.current = points.map((p) => ({
        x: left + ((Date.parse(p.date) - first) / span) * plotW,
        y: top + plotH - (p.value / max) * plotH,
      }));
      const gradient = ctx.createLinearGradient(0, top, 0, height - bottom);
      gradient.addColorStop(0, hero ? 'rgba(171,230,166,.28)' : 'rgba(155,202,119,.32)');
      gradient.addColorStop(1, 'rgba(171,230,166,0)');
      const [start, ...rest] = coords.current;
      ctx.beginPath();
      ctx.moveTo(start.x, height - bottom);
      ctx.lineTo(start.x, start.y);
      rest.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(width - right, height - bottom);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      rest.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = line;
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      const n = width < 450 ? 3 : 5;
      ctx.fillStyle = label;
      ctx.textAlign = 'center';
      for (let i = 0; i < n; i++) {
        const day = new Date(first + (span * i) / (n - 1)).toISOString().slice(0, 10);
        ctx.textAlign = i === 0 ? 'left' : i === n - 1 ? 'right' : 'center';
        ctx.fillText(formatChartDate(day, true), left + (plotW * i) / (n - 1), height - 8);
      }
      const index = active === null || !coords.current[active] ? points.length - 1 : active,
        { x, y } = coords.current[index];
      if (active !== null && coords.current[active]) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = hero ? 'rgba(225,245,225,.5)' : '#a6b3ce';
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, height - bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        setTooltip({
          left: Math.max(5, Math.min(width - 158, x - 76)),
          top: Math.max(3, Math.min(height - 78, y - 65)),
        });
      }
      ctx.beginPath();
      ctx.arc(x, y, active !== null ? 5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = line;
      ctx.fill();
      ctx.strokeStyle = hero ? '#173f34' : dark ? '#182133' : 'white';
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [points, privacy, dark, hero, active]);
  return (
    <>
      {points.length > 1 ? (
        <div
          ref={parent}
          className="chart-canvas"
          onPointerMove={(event) => {
            const x = event.clientX - event.currentTarget.getBoundingClientRect().left;
            let nearest = -1,
              distance = Infinity;
            coords.current.forEach((p, i) => {
              const d = Math.abs(p.x - x);
              if (d < distance) {
                nearest = i;
                distance = d;
              }
            });
            if (nearest >= 0) setActive(nearest);
          }}
          onPointerLeave={() => setActive(null)}
        >
          <canvas
            ref={canvas}
            tabIndex={0}
            aria-label="Historical portfolio value chart. Use left and right arrow keys to inspect recorded values."
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                setActive((i) =>
                  Math.min(
                    points.length - 1,
                    Math.max(0, (i ?? points.length - 1) + (event.key === 'ArrowLeft' ? -1 : 1)),
                  ),
                );
              } else if (event.key === 'Escape') setActive(null);
            }}
            onBlur={() => setActive(null)}
          />
          {point && tooltip && (
            <div
              className="chart-tooltip"
              style={{ left: tooltip.left, top: tooltip.top }}
              role="status"
            >
              <span>{formatChartDate(point.date)}</span>
              <b>{fmtMoney(point.value, privacy)}</b>
            </div>
          )}
        </div>
      ) : (
        <Empty text="Record holdings and dated valuations to see portfolio history." />
      )}
      {points.length > 1 && (
        <details className="chart-data">
          <summary>Recorded values</summary>
          <div className="chart-data-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Value</th>
                </tr>
              </thead>
              <tbody>
                {points
                  .slice()
                  .reverse()
                  .map((p) => (
                    <tr key={p.date}>
                      <td>{formatChartDate(p.date)}</td>
                      <td className="num">{fmtMoney(p.value, privacy)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}
