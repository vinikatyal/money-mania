import { kinds, type Holding, type Kind } from './model.ts';
export type AllocationTarget = { member: string; weights: Record<Kind, number> };
export const zeroWeights = (): Record<Kind, number> =>
  Object.fromEntries(kinds.map((k) => [k, 0])) as Record<Kind, number>;
export function validateTarget(raw: unknown): AllocationTarget {
  const t = raw as AllocationTarget;
  if (
    !t ||
    typeof t.member !== 'string' ||
    !t.member ||
    t.member.length > 80 ||
    !t.weights ||
    typeof t.weights !== 'object' ||
    Array.isArray(t.weights) ||
    Object.keys(t.weights).some((k) => !kinds.includes(k as Kind))
  )
    throw Error('Choose a valid household or member target.');
  if (
    kinds.some(
      (k) =>
        typeof t.weights[k] !== 'number' ||
        !Number.isFinite(t.weights[k]) ||
        t.weights[k] < 0 ||
        t.weights[k] > 100,
    )
  )
    throw Error('Each target weight must be between 0 and 100%.');
  const total = kinds.reduce((n, k) => n + t.weights[k], 0);
  if (Math.abs(total - 100) > 0.000001) throw Error('Target weights must total 100%.');
  return { member: t.member, weights: { ...t.weights } };
}
export function allocationDrift(holdings: Holding[], target: AllocationTarget, contribution = 0) {
  validateTarget(target);
  if (!Number.isFinite(contribution) || contribution < 0 || contribution > 1e12)
    throw Error('Enter a contribution between ₹0 and ₹1 trillion.');
  const missing = holdings.filter((h) => h.value === null).length;
  const total = holdings.reduce((n, h) => n + (h.value ?? 0), 0);
  const rows = kinds.map((kind) => {
    const value = holdings.filter((h) => h.kind === kind).reduce((n, h) => n + (h.value ?? 0), 0);
    const actual = total > 0 ? (value / total) * 100 : 0;
    const targetValue = ((total + contribution) * target.weights[kind]) / 100;
    return {
      kind,
      value,
      actual,
      target: target.weights[kind],
      drift: actual - target.weights[kind],
      adjustment: targetValue - value,
      contribution: 0,
    };
  });
  const gaps = rows.reduce((n, r) => n + Math.max(0, r.adjustment), 0);
  let pennies = Math.round(contribution * 100);
  const underweight = rows.filter((r) => r.adjustment > 0);
  for (let i = 0; i < underweight.length; i++) {
    const r = underweight[i];
    const amount =
      i === underweight.length - 1
        ? pennies
        : Math.min(pennies, Math.floor((contribution * 100 * r.adjustment) / gaps));
    r.contribution = amount / 100;
    pennies -= amount;
  }
  return { total, missing, rows, actionable: missing === 0, contribution };
}
