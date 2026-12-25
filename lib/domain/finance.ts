import { validateNpsSchemes, type NpsScheme } from './nps.ts';
import { validateTarget, type AllocationTarget } from './allocation-targets.ts';
import { portfolioHoldings, replay, validateDraft } from './ledger.ts';
import { isDate, keyOf, quoteKey, today, type Holding, type Snapshot } from './model.ts';
import { readCsv } from '../statements/csv.ts';

export const FINANCE_KEY = 'moniq-finance-v1';
export type Deposit = {
  member: string;
  account: string;
  kind: 'fd';
  symbol: string;
  name: string;
  annualRate: number | null;
  maturityDate: string | null;
};
export type Disclosure = {
  symbol: string;
  kind: 'mutual_fund' | 'etf';
  date: string;
  source: string;
  companies: { isin: string; name: string; weight: number }[];
};
export type Proposal = {
  id: string;
  member: string;
  account: string;
  kind: 'equity' | 'etf';
  symbol: string;
  name: string;
  date: string;
  type: 'SPLIT' | 'BONUS' | 'DIVIDEND';
  ratio: number;
  amount: number;
  source: string;
  baseline: string;
  status: 'pending' | 'approved' | 'rejected' | 'undone';
  entryId?: string;
};
export type FinanceData = {
  npsSchemes?: NpsScheme[];
  targets?: AllocationTarget[];
  autoPrices?: boolean;
  deposits: Deposit[];
  disclosures: Disclosure[];
  proposals: Proposal[];
  dismissed: string[];
};
export const emptyFinance = (): FinanceData => ({
  deposits: [],
  disclosures: [],
  proposals: [],
  dismissed: [],
});
const text = (v: unknown, max = 200): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= max;
const finite = (v: unknown, max = 1e12): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
export function validateDeposit(raw: unknown): Deposit {
  const d = raw as Deposit;
  if (
    !d ||
    !text(d.member, 80) ||
    !text(d.account) ||
    !text(d.symbol, 80) ||
    !text(d.name) ||
    d.kind !== 'fd' ||
    (d.annualRate !== null && !finite(d.annualRate, 100)) ||
    (d.maturityDate !== null && !isDate(d.maturityDate))
  )
    throw Error('Enter valid FD details, annual rate (0–100%) and maturity date.');
  return {
    member: d.member,
    account: d.account.trim(),
    kind: 'fd',
    symbol: d.symbol.trim().toUpperCase(),
    name: d.name.trim(),
    annualRate: d.annualRate,
    maturityDate: d.maturityDate,
  };
}
export function validateDisclosure(raw: unknown): Disclosure {
  const d = raw as Disclosure;
  if (
    !d ||
    !text(d.symbol, 80) ||
    !['mutual_fund', 'etf'].includes(d.kind) ||
    !isDate(d.date) ||
    d.date > today() ||
    !text(d.source, 500) ||
    !Array.isArray(d.companies) ||
    !d.companies.length ||
    d.companies.length > 2000
  )
    throw Error('Enter a fund, past disclosure date, source and company holdings.');
  const seen = new Set<string>();
  let total = 0;
  const companies = d.companies.map((c) => {
    if (
      !c ||
      !/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(c.isin) ||
      !text(c.name) ||
      !finite(c.weight, 100) ||
      c.weight <= 0 ||
      seen.has(c.isin)
    )
      throw Error(
        'Each company needs a unique 12-character ISIN, name and weight above 0 and at most 100%.',
      );
    seen.add(c.isin);
    total += c.weight;
    return { isin: c.isin, name: c.name.trim(), weight: c.weight };
  });
  if (total > 100.000001) throw Error('Disclosure weights cannot exceed 100%.');
  return {
    symbol: d.symbol.trim().toUpperCase(),
    kind: d.kind,
    date: d.date,
    source: d.source.trim(),
    companies,
  };
}
export function parseDisclosureCsv(csv: string) {
  if (csv.length > 500_000) throw Error('Disclosure CSV exceeds 500 KB.');
  const [header, ...rows] = readCsv(csv.replace(/^\uFEFF/, ''));
  if (!header || header.join(',').toLowerCase() !== 'isin,name,weight')
    throw Error('Use CSV columns: isin,name,weight.');
  return rows.map((row) => {
    if (row.length !== 3 || !row[2]) throw Error('Each CSV row needs ISIN, name and weight.');
    return { isin: row[0].toUpperCase(), name: row[1], weight: Number(row[2]) };
  });
}
export function validateFinance(raw: unknown): FinanceData {
  const f = raw as FinanceData;
  if (
    !f ||
    !['deposits', 'disclosures', 'proposals', 'dismissed'].every((k) =>
      Array.isArray(f[k as keyof FinanceData]),
    )
  )
    throw Error('Invalid finance data.');
  if (f.npsSchemes !== undefined) validateNpsSchemes(f.npsSchemes);
  if (f.autoPrices !== undefined && typeof f.autoPrices !== 'boolean')
    throw Error('Invalid price-refresh preference.');
  if (f.targets !== undefined) {
    if (!Array.isArray(f.targets)) throw Error('Invalid allocation targets.');
    f.targets.forEach(validateTarget);
    if (new Set(f.targets.map((t) => t.member)).size !== f.targets.length)
      throw Error('Duplicate allocation target.');
  }
  f.deposits.forEach(validateDeposit);
  f.disclosures.forEach(validateDisclosure);
  for (const p of f.proposals) {
    if (
      !p ||
      !text(p.id) ||
      !text(p.member, 80) ||
      !text(p.account) ||
      !text(p.symbol, 80) ||
      !text(p.name) ||
      !isDate(p.date) ||
      !['equity', 'etf'].includes(p.kind) ||
      !['SPLIT', 'BONUS', 'DIVIDEND'].includes(p.type) ||
      !finite(p.ratio, 1000) ||
      p.ratio <= 0 ||
      !finite(p.amount) ||
      !text(p.source, 500) ||
      typeof p.baseline !== 'string' ||
      !['pending', 'approved', 'rejected', 'undone'].includes(p.status) ||
      (['approved', 'undone'].includes(p.status) && !text(p.entryId))
    )
      throw Error('Invalid corporate-action review record.');
  }
  if (f.dismissed.some((x) => !text(x, 2000))) throw Error('Invalid dismissed alerts.');
  for (const keys of [
    f.deposits.map(keyOf),
    f.disclosures.map((d) => quoteKey(d.kind, d.symbol) + '|' + d.date),
    f.proposals.map((p) => p.id),
    f.dismissed,
  ])
    if (new Set(keys).size !== keys.length) throw Error('Duplicate finance records.');
  return structuredClone(f);
}
export function financeFromMetadata(metadata: { key: string; value: string }[]): FinanceData {
  const row = metadata.find((m) => m.key === FINANCE_KEY);
  return row ? validateFinance(JSON.parse(row.value)) : emptyFinance();
}
export function actionBaseline(
  s: Snapshot,
  p: Pick<Proposal, 'member' | 'account' | 'kind' | 'symbol'>,
) {
  const key = keyOf(p);
  return JSON.stringify({
    entries: s.entries.filter((e) => keyOf(e) === key).sort((a, b) => a.id.localeCompare(b.id)),
    balances: s.balances.filter((b) => keyOf(b) === key).sort((a, b) => a.id.localeCompare(b.id)),
  });
}
export function proposalEntry(s: Snapshot, p: Proposal) {
  if (!isDate(p.date) || p.date > today())
    throw Error('Corporate actions must have an effective date on or before today.');
  const previous = new Date(Date.parse(p.date) - 86400000).toISOString().slice(0, 10);
  const entries = s.entries.filter((e) => keyOf(e) === keyOf(p));
  const balances = s.balances.filter((b) => keyOf(b) === keyOf(p));
  const h = portfolioHoldings(entries, s.quotes, balances, previous)[0];
  if (!h || !h.units) throw Error('No holding recorded before the effective date.');
  if (p.type !== 'DIVIDEND' && (h.cost === null || replay(entries, [], previous).issues.length))
    throw Error('Complete and reconcile acquisition lots before applying a split or bonus.');
  if (
    p.type === 'SPLIT' &&
    h.lots.some((l) => Math.abs(l.units * p.ratio - Math.round(l.units * p.ratio)) > 1e-7)
  )
    throw Error(
      'Fractional consolidations need manual reconciliation; only whole-share results are supported.',
    );
  if (p.type === 'BONUS' && Math.abs(h.units * p.ratio - Math.round(h.units * p.ratio)) > 1e-7)
    throw Error('Fractional bonus entitlements need manual reconciliation.');
  return validateDraft({
    ...p,
    quantity:
      p.type === 'DIVIDEND' ? 0 : p.type === 'SPLIT' ? p.ratio : Math.round(h.units * p.ratio),
    price: 0,
    amount: p.type === 'DIVIDEND' ? p.amount : 0,
    fees: 0,
  });
}
export function lookThrough(holdings: Holding[], disclosures: Disclosure[], asOf: string) {
  const latest = new Map<string, Disclosure>();
  for (const d of disclosures) {
    const key = quoteKey(d.kind, d.symbol);
    if (d.date <= asOf && (!latest.has(key) || latest.get(key)!.date < d.date)) latest.set(key, d);
  }
  const companies = new Map<string, { isin: string; name: string; value: number }>();
  const funds = new Map<string, { name: string; value: number; disclosure: Disclosure }>();
  let eligible = 0,
    covered = 0;
  const missing: string[] = [];
  for (const h of holdings) {
    if (!['equity', 'mutual_fund', 'etf'].includes(h.kind) || h.value === null) continue;
    eligible += h.value;
    if (h.kind === 'equity') {
      // ISIN identity is required to merge direct and indirect company exposure reliably.
      if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(h.symbol)) {
        missing.push(h.name + ' (needs ISIN)');
        continue;
      }
      const c = companies.get(h.symbol) ?? { isin: h.symbol, name: h.name, value: 0 };
      c.value += h.value;
      companies.set(h.symbol, c);
      covered += h.value;
      continue;
    }
    const key = quoteKey(h.kind, h.symbol),
      d = latest.get(key);
    if (!d) {
      missing.push(h.name);
      continue;
    }
    const f = funds.get(key) ?? { name: h.name, value: 0, disclosure: d };
    f.value += h.value;
    funds.set(key, f);
    for (const c of d.companies) {
      const value = (h.value * c.weight) / 100;
      const row = companies.get(c.isin) ?? { isin: c.isin, name: c.name, value: 0 };
      row.value += value;
      companies.set(c.isin, row);
      covered += value;
    }
  }
  const pairs: { a: string; b: string; percent: number }[] = [];
  const list = [...funds.values()];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const weights = new Map(list[j].disclosure.companies.map((c) => [c.isin, c.weight]));
      pairs.push({
        a: list[i].name,
        b: list[j].name,
        percent: list[i].disclosure.companies.reduce(
          (n, c) => n + Math.min(c.weight, weights.get(c.isin) ?? 0),
          0,
        ),
      });
    }
  return {
    companies: [...companies.values()].sort((a, b) => b.value - a.value),
    pairs: pairs.sort((a, b) => b.percent - a.percent),
    eligible,
    covered,
    missing: [...new Set(missing)],
    funds: list,
  };
}
export type FinanceAlert = { id: string; title: string; detail: string; href: string };
export function financeAlerts(s: Snapshot, holdings: Holding[], asOf: string): FinanceAlert[] {
  const f = s.finance ?? emptyFinance(),
    alerts: FinanceAlert[] = [];
  for (const d of f.deposits) {
    if (!d.maturityDate || !holdings.some((h) => h.key === keyOf(d))) continue;
    const days = Math.round((Date.parse(d.maturityDate) - Date.parse(asOf)) / 86400000);
    if (days <= 30)
      alerts.push({
        id: 'maturity:' + keyOf(d) + ':' + d.maturityDate,
        title:
          days < 0
            ? 'FD maturity passed'
            : days === 0
              ? 'FD matures today'
              : 'FD matures within 30 days',
        detail: `${d.name} · ${d.maturityDate}. Record the payout or renewal when confirmed.`,
        href: '/deposits',
      });
  }
  for (const h of holdings) {
    if (h.value === null)
      alerts.push({
        id: 'missing-price:' + h.key,
        title: 'Missing valuation',
        detail: h.name,
        href: '/health',
      });
    else if (h.priceDate && Date.parse(asOf) - Date.parse(h.priceDate) > 7 * 86400000)
      alerts.push({
        id: 'stale:' + h.key + ':' + h.priceDate,
        title: 'Price is over seven days old',
        detail: `${h.name} · ${h.priceDate}`,
        href: '/health',
      });
  }
  const keys = new Set(holdings.map((h) => h.key));
  for (const p of f.proposals)
    if (p.status === 'pending' && keys.has(keyOf(p)))
      alerts.push({
        id: 'review:' + p.id,
        title: 'Corporate action awaiting review',
        detail: `${p.name} · ${p.type} · ${p.date}`,
        href: '/inbox',
      });
  const exposure = lookThrough(holdings, f.disclosures, asOf);
  for (const fund of exposure.funds)
    if (Date.parse(asOf) - Date.parse(fund.disclosure.date) > 90 * 86400000)
      alerts.push({
        id:
          'disclosure:' +
          quoteKey(fund.disclosure.kind, fund.disclosure.symbol) +
          ':' +
          fund.disclosure.date,
        title: 'Fund disclosure is over 90 days old',
        detail: `${fund.name} · ${fund.disclosure.date}`,
        href: '/allocation',
      });
  return alerts;
}
