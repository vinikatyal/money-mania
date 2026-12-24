import { money, pct, qty } from '../domain/model';
export const palette = [
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#d99524',
  '#14b8a6',
  '#0891b2',
  '#e87983',
  '#64748b',
  '#b7791f',
];
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
export const fmtMoney = (v: number | null, privacy: boolean, decimals = false) =>
  privacy ? '₹ •••••' : money(v, !decimals);
export const fmtQty = (v: number, privacy: boolean) => (privacy ? '•••' : qty(v));
export const fmtPct = (v: number | null, privacy: boolean) => (privacy ? '•••%' : pct(v));
