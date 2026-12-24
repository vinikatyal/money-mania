'use client';
import { useEffect, useRef, useState } from 'react';
import { money } from '../../lib/domain/model';
import { fmtMoney } from '../../lib/utils/formatting';
import { Empty } from './primitives';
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
        line = hero ? '#65dfb9' : dark ? '#65dfb9' : '#10b981',
        label = hero ? '#c4e9e0' : dark ? '#9db7c4' : '#476173',
        grid = hero ? 'rgba(186,230,220,0.19)' : dark ? '#294457' : '#d4e7e2';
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
      gradient.addColorStop(0, hero ? 'rgba(16,185,129,.28)' : 'rgba(16,185,129,.20)');
      gradient.addColorStop(1, 'rgba(16,185,129,0)');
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
      ctx.strokeStyle = hero ? '#0d1b2a' : dark ? '#182133' : 'white';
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
          className={
            'chart-canvas w-full h-56 relative cursor-crosshair touch-pan-y [&_canvas]:block [&_canvas]:w-full [&_canvas]:h-full [&_canvas]:rounded-control-sm wide:h-63 max-mobile:h-53'
          }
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
              className={
                'chart-tooltip absolute z-2 pointer-events-none py-2 px-2.75 [background:#fdfffa] text-[#183a37] border border-solid [border-color:#dce7d9] rounded-lg shadow-chart-tooltip min-w-36.25 [&_span]:block [&_span]:text-caption-lg [&_span]:text-[#4c625e] [&_b]:text-base [&_b]:font-bold'
              }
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
        <details
          className={
            'chart-data [&_summary]:cursor-pointer [&_summary]:w-[max-content] [&_summary]:max-w-full [&_summary]:py-1 [&_summary]:px-0 text-(--sub) text-xs [&_table]:text-(--ink) [&_th]:bg-(--surface2) [&_th]:text-(--sub) [&_td]:border-(--border-light) [&_th]:border-(--border-light)'
          }
        >
          <summary>Recorded values</summary>
          <div
            className={
              'chart-data-scroll max-h-45 overflow-auto mt-2 border border-solid rounded-lg border-(--border)'
            }
          >
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {points
                  .slice()
                  .reverse()
                  .map((p) => (
                    <tr key={p.date}>
                      <td>{formatChartDate(p.date)}</td>
                      <td
                        className={
                          'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                        }
                      >
                        {fmtMoney(p.value, privacy)}
                      </td>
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
