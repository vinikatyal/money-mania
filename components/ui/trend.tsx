'use client';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { fmtPct } from '../../lib/utils/formatting';
export function Trend({ value, privacy }: { value: number | null; privacy: boolean }) {
  return (
    <span className={'trend ' + ((value ?? 0) >= 0 ? 'positive' : 'negative')}>
      {(value ?? 0) >= 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}{' '}
      {fmtPct(value, privacy)}
    </span>
  );
}
