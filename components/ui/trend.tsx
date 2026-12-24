'use client';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { fmtPct } from '../../lib/utils/formatting';
export function Trend({ value, privacy }: { value: number | null; privacy: boolean }) {
  return (
    <span
      className={
        'trend inline-flex items-center gap-0.5 text-xs font-semibold whitespace-nowrap ' +
        ((value ?? 0) >= 0 ? 'positive text-(--positive)!' : 'negative text-(--negative)!')
      }
    >
      {(value ?? 0) >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{' '}
      {fmtPct(value, privacy)}
    </span>
  );
}
