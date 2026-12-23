import { validateDraft } from '../domain/ledger.ts';
import {
  fingerprint,
  isDate,
  keyOf,
  quoteKey,
  round,
  today,
  type Balance,
  type Draft,
  type Kind,
  type Quote,
  type Snapshot,
} from '../domain/model.ts';
import { previewCsv, readCsv } from './csv.ts';

export type StatementRow = {
  row: number;
  status: 'new' | 'duplicate' | 'invalid' | 'skipped';
  draft: Draft | null;
  balance?: Omit<Balance, 'id'>;
  quote?: Quote;
  error: string;
  label?: string;
};
export type Statement = { format: string; rows: StatementRow[]; warnings: string[] };
export type ImportOptions = { member: string; account?: string };
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/;
const ISIN = /\bIN[A-Z0-9]{10}\b/;
const DATE = /\b(?:\d{1,2}[-/ ](?:[A-Za-z]{3}|\d{1,2})[-/ ]\d{4}|\d{4}-\d{2}-\d{2})\b/;
const N = /^\(?-?\d[\d,]*(?:\.\d+)?\)?$/;
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function dateOf(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (isDate(raw.slice(0, 10))) return raw.slice(0, 10);
  let m =
    raw.match(/^(\d{1,2})[-/ ]([A-Za-z]{3}|\d{1,2})[-/ ](\d{4})/) ||
    raw.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (m) {
    const month = /^\d+$/.test(m[2]) ? Number(m[2]) : months.indexOf(m[2].toLowerCase()) + 1;
    const d = `${m[3]}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (isDate(d)) return d;
  }
  // Excel serial dates (date columns only).
  if (/^\d{5}(?:\.\d+)?$/.test(raw)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(raw)) * 86400000)
      .toISOString()
      .slice(0, 10);
    if (d <= today()) return d;
  }
  throw Error('Unrecognized statement date.');
}
function numeric(v: unknown): number {
  const s = String(v ?? '').trim();
  if (!N.test(s)) throw Error('Invalid numeric value.');
  const n = Number(s.replaceAll(',', '').replace(/^\((.*)\)$/, '-$1'));
  if (!Number.isFinite(n) || Math.abs(n) > 1e12) throw Error('Invalid numeric value.');
  return n;
}
function memberFor(state: Snapshot, options: ImportOptions, pan?: string) {
  const m = pan
    ? state.members.find((x) => x.pan.toUpperCase() === pan.toUpperCase())
    : state.members.find((x) => x.id === options.member);
  if (!m)
    throw Error(
      pan
        ? 'Statement PAN does not match a family member. Add the member in Settings.'
        : 'Choose a family member.',
    );
  return m.id;
}
function accountFor(options: ImportOptions, fallback: string) {
  const account = options.account?.trim() || fallback;
  if (account.length > 200) throw Error('Account name is too long.');
  return account;
}
function assetKind(isin: string, name: string): Kind {
  if (
    /\bSGB(?:\b|\d|(?:JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\d)|sovereign\s+gold\s+bond/i.test(
      name,
    )
  )
    return 'sgb';
  if (/\bETF\b|BEES\b/i.test(name)) return 'etf';
  return isin.startsWith('INF') ? 'mutual_fund' : 'equity';
}
function status(row: number, error: string, kind: 'invalid' | 'skipped' = 'invalid'): StatementRow {
  return { row, status: kind, draft: null, error };
}
function transaction(row: number, input: Record<string, unknown>): StatementRow {
  return { row, status: 'new', draft: validateDraft(input), error: '' };
}
function balanceRow(
  row: number,
  b: Omit<Balance, 'id'>,
  label: string,
  price?: number,
): StatementRow {
  if (
    !isDate(b.date) ||
    b.date > today() ||
    !Number.isFinite(b.units) ||
    b.units < 0 ||
    !b.account ||
    !b.symbol
  )
    throw Error('Invalid statement holding or date.');
  return {
    row,
    status: 'new',
    draft: null,
    balance: { ...b, ...(label.trim() ? { name: label.trim().slice(0, 200) } : {}) },
    label,
    error: 'Statement balance (not a purchase)',
    quote: price && price > 0 ? { symbol: b.symbol, kind: b.kind, date: b.date, price } : undefined,
  };
}
export function classifyStatement(statement: Statement, state: Snapshot): Statement {
  const known = new Map<string, number>(),
    seen = new Map<string, number>();
  for (const e of state.entries) {
    const k = fingerprint(e);
    known.set(k, (known.get(k) || 0) + 1);
  }
  const holdings = new Set(state.balances.map((b) => JSON.stringify([keyOf(b), b.date, b.units])));
  const prices = new Map(
    state.quotes.map((q) => [`${quoteKey(q.kind, q.symbol)}|${q.date}`, q.price]),
  );
  return {
    ...statement,
    rows: statement.rows.map((r) => {
      if (r.status === 'invalid' || r.status === 'skipped') return r;
      if (r.draft) {
        const k = fingerprint(r.draft),
          n = (seen.get(k) || 0) + 1;
        seen.set(k, n);
        return { ...r, status: n <= (known.get(k) || 0) ? 'duplicate' : 'new' };
      }
      if (r.balance) {
        const k = JSON.stringify([keyOf(r.balance), r.balance.date, r.balance.units]);
        const old = holdings.has(k);
        holdings.add(k);
        const pk = r.quote ? `${quoteKey(r.quote.kind, r.quote.symbol)}|${r.quote.date}` : '';
        const existing = pk ? prices.get(pk) : undefined;
        const quote = existing === undefined ? r.quote : undefined;
        if (quote) prices.set(pk, quote.price);
        return {
          ...r,
          balance: old ? undefined : r.balance,
          quote,
          status: old && !quote ? 'duplicate' : 'new',
        };
      }
      return r;
    }),
  };
}
const norm = (s: unknown) =>
  String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const aliases: Record<string, string[]> = {
  symbol: [
    'symbol',
    'scrip',
    'scrip_name',
    'trading_symbol',
    'tradingsymbol',
    'stock_symbol',
    'scheme_name',
    'fund_name',
    'security',
    'instrument',
  ],
  date: ['trade_date', 'date', 'execution_date', 'txn_date', 'transaction_date', 'order_date'],
  type: ['trade_type', 'type', 'buy_sell', 'transaction_type', 'txn_type', 'action', 'side'],
  quantity: ['quantity', 'qty', 'units', 'trade_qty', 'traded_qty'],
  price: ['price', 'trade_price', 'avg_price', 'average_price', 'rate', 'nav', 'execution_price'],
  isin: ['isin', 'isin_code'],
  segment: ['segment', 'market_segment'],
  exchange: ['exchange', 'exch'],
  pan: ['pan'],
  fees: ['fees', 'charges', 'brokerage'],
};
export function parseTradebook(
  sheets: string[][][],
  state: Snapshot,
  options: ImportOptions,
  filename: string,
): Statement {
  const rows: StatementRow[] = [];
  let headerFound = false,
    number = 0;
  const account = accountFor(options, 'Zerodha');
  for (const sheet of sheets) {
    const head = sheet.findIndex((cells) => {
      const h = cells.map(norm);
      return ['symbol', 'date', 'type', 'quantity', 'price'].every((k) =>
        aliases[k].some((a) => h.includes(a)),
      );
    });
    if (head < 0) continue;
    headerFound = true;
    const header = sheet[head].map(norm);
    const find = (cells: string[], k: string) =>
      cells[header.findIndex((h) => aliases[k]?.includes(h))] || '';
    const pan = sheet.slice(0, head).flat().join(' ').match(PAN)?.[0];
    for (const cells of sheet.slice(head + 1)) {
      number++;
      if (!cells.some(Boolean)) continue;
      const row = number;
      const symbol = find(cells, 'symbol');
      const side = find(cells, 'type').toUpperCase();
      const date = find(cells, 'date');
      if (!symbol && !date) continue;
      try {
        const segment = find(cells, 'segment').toUpperCase(),
          exch = find(cells, 'exchange').toUpperCase();
        if (
          (segment && !['EQ', 'MF', 'SM', 'BE', 'BZ', 'GB', 'SLB'].includes(segment)) ||
          ['NFO', 'BFO', 'MCX', 'CDS'].includes(exch)
        ) {
          rows.push(status(row, 'Unsupported derivative or non-delivery trade.', 'skipped'));
          continue;
        }
        if (!['BUY', 'SELL'].includes(side)) throw Error('Unsupported trade side.');
        const isin = find(cells, 'isin').toUpperCase();
        if (isin && !ISIN.test(isin)) throw Error('Invalid ISIN.');
        const quantity = numeric(find(cells, 'quantity')),
          price = numeric(find(cells, 'price'));
        rows.push(
          transaction(row, {
            member: memberFor(state, options, find(cells, 'pan') || pan),
            account,
            kind: assetKind(isin, symbol),
            symbol: isin || symbol,
            name: symbol,
            date: dateOf(date),
            type: side,
            quantity,
            price,
            amount: round(quantity * price),
            fees: find(cells, 'fees') ? numeric(find(cells, 'fees')) : 0,
          }),
        );
      } catch (e) {
        rows.push(status(row, (e as Error).message));
      }
    }
  }
  if (!headerFound || !rows.length)
    throw Error(`No recognizable delivery tradebook in ${filename}.`);
  return {
    format: 'Broker tradebook',
    rows,
    warnings: [
      'Tradebooks use executed trade prices; fees are included only when an explicit fee column exists. Use the same account name for overlapping statements.',
    ],
  };
}
export function parseCdslCsv(rows: string[][], state: Snapshot, options: ImportOptions): Statement {
  let bo = '',
    pan = '',
    date = '',
    header: string[] = [];
  let type = '';
  const out: StatementRow[] = [];
  for (let i = 0; i < rows.length; i++) {
    const c = rows[i],
      h = c.map(norm);
    const s = c.join(' ');
    if (h[0] === 'bo_id') bo = s.match(/\b\d{16}\b/)?.[0] || '';
    if (h[0] === 'pan') pan = s.match(PAN)?.[0] || '';
    if (h[0] === 'period') {
      const dates = s.match(new RegExp(DATE.source, 'g'));
      if (dates?.length) date = dateOf(dates.at(-1));
    }
    if (
      h.includes('isin') &&
      (h.includes('total_holding_quantity') ||
        h.includes('free_quantity') ||
        h.includes('debit_credit'))
    ) {
      header = h;
      type = h.includes('debit_credit') ? 'transaction' : 'holding';
      continue;
    }
    if (!header.length) continue;
    const get = (...keys: string[]) => c[header.findIndex((k) => keys.includes(k))] || '';
    const isin = get('isin').toUpperCase();
    if (!ISIN.test(isin)) continue;
    try {
      const name = get('security_description', 'security_name') || isin;
      const member = memberFor(state, options, pan || undefined);
      const account = accountFor(options, bo ? `Demat ${bo}` : 'CDSL Demat');
      const kind = assetKind(isin, name);
      if (type === 'transaction') {
        out.push(
          status(
            i + 1,
            'Depository movement without verified trade cost; import broker tradebook for this transaction.',
            'skipped',
          ),
        );
        continue;
      }
      let unitsStr = get('total_holding_quantity', 'total_quantity', 'balance_quantity');
      const units = unitsStr
        ? numeric(unitsStr)
        : ['free_quantity', 'locked_quantity', 'pledged_quantity', 'earmarked_quantity'].reduce(
            (n, k) => n + (get(k) ? numeric(get(k)) : 0),
            0,
          );
      const val = get('market_value_inr', 'market_value');
      out.push(
        balanceRow(
          i + 1,
          { member, account, kind, symbol: isin, date, units },
          name,
          val && units > 0 ? numeric(val) / units : undefined,
        ),
      );
    } catch (e) {
      out.push(status(i + 1, (e as Error).message));
    }
  }
  if (!out.length) throw Error('No readable CDSL transaction or holding rows.');
  return {
    format: 'CDSL UDiFF',
    rows: out,
    warnings: [
      'Depository movements do not establish acquisition costs. Holdings are recorded for valuation and reconciliation; import the corresponding broker tradebook to establish acquisition history.',
    ],
  };
}
export function parseDpc9(text: string, state: Snapshot, options: ImportOptions): Statement {
  let bo = '',
    pan = '',
    date = '',
    isin = '',
    name = '';
  const rows: StatementRow[] = [];
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    const p = line
      .trim()
      .split('~')
      .map((x) => x.trim());
    const rec = p[0];
    if (!rec) continue;
    const b = p.find((x) => /^\d{16}$/.test(x));
    if (b) bo = b;
    const a = p.find((x) => PAN.test(x));
    if (a) pan = a;
    if (rec === '01') {
      const ds = p
        .slice(1)
        .filter((x) => /^\d{8}$/.test(x))
        .flatMap((x) => {
          try {
            return [dateOf(x)];
          } catch {
            return [];
          }
        });
      date = ds.at(-1) || '';
      isin = '';
      continue;
    }
    const idx = p.findIndex((x) => ISIN.test(x));
    if (rec === '02') {
      if (idx >= 0) {
        isin = p[idx];
        name = p[idx + 1] || isin;
      }
      continue;
    }
    if (['04', '05', '06', '07'].includes(rec)) {
      if (
        rec === '05' ||
        (rec === '04' && (p.some((x) => /^(CR|DR|IN|OUT|BUY|SELL|C|D)$/.test(x)) || idx !== 1))
      ) {
        rows.push(
          status(
            i + 1,
            'Depository movement omitted: no verified acquisition or sale cost.',
            'skipped',
          ),
        );
        continue;
      }
      if (rec === '07' || rec === '04' || rec === '06') {
        try {
          if (idx < 0) throw Error('Unrecognized DPC9 holding layout.');
          isin = p[idx];
          name = p[idx + 1] || isin;
          const units = numeric(p[idx + 2]);
          let d = date;
          try {
            if (p[idx + 4]) d = dateOf(p[idx + 4]);
          } catch {}
          const val = p[idx + 3] ? numeric(p[idx + 3]) : undefined;
          rows.push(
            balanceRow(
              i + 1,
              {
                member: memberFor(state, options, pan || undefined),
                account: accountFor(options, bo ? `Demat ${bo}` : 'CDSL Demat'),
                kind: assetKind(isin, name),
                symbol: isin,
                date: d,
                units,
              },
              name,
              val && units > 0 ? val / units : undefined,
            ),
          );
        } catch (e) {
          rows.push(status(i + 1, (e as Error).message));
        }
      }
    }
  }
  if (!rows.length) throw Error('No readable DPC9 records.');
  return {
    format: 'CDSL DPC9',
    rows,
    warnings: [
      'Only explicit priced holdings are valued; depository transfers are not treated as trades.',
    ],
  };
}

const NUMBER = '(?:\\(?-?\\d[\\d,]*(?:\\.\\d+)?\\)?)';
const numTail = new RegExp(`^(.*?)\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})$`);
export type PdfTextRow = { y: number; cells: { x: number; s: string; w: number }[] };

/** Read modern NSDL e-CAS tables by their physical columns, not a generic numeric suffix. */
function parseNsdlPages(
  pages: PdfTextRow[][],
  state: Snapshot,
  options: ImportOptions,
  date: string,
  documentPan?: string,
): Statement | null {
  const rows: StatementRow[] = [];
  const warnings = new Set([
    'NSDL holdings are reported balances, not acquisition lots. Import earlier detailed statements or broker tradebooks for complete cost and tax history.',
  ]);
  type Layout = 'equity' | 'bond' | 'cdsl' | 'folio' | 'trade';
  let layout: Layout | null = null;
  let account = '';
  let government = false;
  let scheme: { symbol: string; account: string; name: string } | null = null;
  let recognized = false;
  let row = 0;
  const text = (r: PdfTextRow) => r.cells.map((c) => c.s).join(' ');
  // Header-defined columns: numeric cells must be wholly on the right of
  // the description column. Exact column counts prevent shifted/partial rows
  // from being interpreted as units or market prices.
  let numbersFrom = 0;
  const numbers = (r: PdfTextRow) =>
    r.cells.filter((c) => c.x + c.w / 2 >= numbersFrom && N.test(c.s));
  const nameFrom = (r: PdfTextRow) =>
    r.cells
      .filter((c) => c.x + c.w / 2 < numbersFrom && !ISIN.test(c.s))
      .map((c) => c.s)
      .join(' ')
      .trim();
  const reject = (id: string, error: unknown) =>
    rows.push({ ...status(row, (error as Error).message, 'skipped'), label: id });
  const member = () => memberFor(state, options, documentPan);

  for (const page of pages) {
    let preceding: PdfTextRow | undefined;
    for (const [lineIndex, line] of page.entries()) {
      row++;
      const s = text(line);
      const dp = s.match(/DP\s*ID\s*:?\s*(IN\d{6}|\d{8})\s*Client\s*ID\s*:?\s*(\d{8})\b/i);
      if (dp) {
        account = `Demat ${dp[1].toUpperCase()}${dp[2]}`;
        government = false;
        layout = null;
        scheme = null;
        continue;
      }
      // Numbered end-of-statement section titles may contain a prefix.
      // Ignore the repeated navigation bar (several separate text cells).
      if (line.cells.length === 1 && /\b(?:Your Account|Demat Account)\b/i.test(s)) {
        layout = null;
        government = false;
        scheme = null;
        continue;
      }
      if (line.cells.length === 1 && /\bGovernment Securities\b/i.test(s)) {
        government = true;
        layout = null;
        continue;
      }
      const header = /^ISIN\b/i.test(s);
      if (header && /Folio No\.?/i.test(s) && /Current NAV/i.test(s) && /Current Value/i.test(s)) {
        layout = 'folio';
      } else if (
        header &&
        /Current Bal\.?/i.test(s) &&
        /Safekeep Bal\.?/i.test(s) &&
        /Market Price/i.test(s)
      ) {
        layout = 'cdsl';
      } else if (
        header &&
        /Coupon Rate/i.test(s) &&
        /Maturity/i.test(s) &&
        /Market Price/i.test(s)
      ) {
        layout = 'bond';
      } else if (
        header &&
        /Company Name/i.test(s) &&
        /Face Value/i.test(s) &&
        /No\. of/i.test(s) &&
        /Market/i.test(s)
      ) {
        layout = 'equity';
      } else if (
        /^Date\s+Transaction Details\b/i.test(s) &&
        /Stamp Duty/i.test(s) &&
        /NAV/i.test(s) &&
        /Price/i.test(s)
      ) {
        layout = 'trade';
      } else if (
        /^(?:Sub[ -]?Total|Grand Total|Total Holdings|Demat Account\b|Mutual Fund Folios\b|Mutual Funds Transaction Statement|Your Account$|About NSDL)/i.test(
          s,
        )
      ) {
        layout = null;
        government = false;
        scheme = null;
        continue;
      } else {
        if (!layout) continue;
        if (layout === 'trade') {
          const isin = s.match(ISIN)?.[0];
          const folio = s.match(/Folio\s*No\.?\s*[-:]\s*([\d/-]+(?:\s*\/\s*\d+)?)/i)?.[1];
          if (isin && folio) {
            scheme = {
              symbol: isin,
              account: `Folio ${folio.replace(/\s/g, '')}`,
              name:
                s
                  .split(/\bISIN\s*[-:]/i)[0]
                  .trim()
                  .slice(0, 200) || isin,
            };
            continue;
          }
          const txDate = s.match(new RegExp(`^(${DATE.source})\\s+`))?.[1];
          if (!txDate) continue;
          if (!scheme) {
            rows.push(
              status(row, 'Missing NSDL mutual fund transaction folio or ISIN.', 'skipped'),
            );
            continue;
          }
          try {
            const values = numbers(line);
            if (values.length !== 5)
              throw Error('Unrecognized NSDL mutual fund transaction columns.');
            const [amount, fee, nav, price, signedUnits] = values.map((c) => numeric(c.s));
            const desc = line.cells
              .filter((c) => c.x + c.w / 2 < numbersFrom)
              .map((c) => c.s)
              .join(' ');
            if (/reversal|bonus|merger|split|segregat|transmission|dividend|IDCW/i.test(desc))
              throw Error('Corporate action or non-trade requires manual review.');
            const buy = /purchase|investment|SIP|switch[ -]?in|allotment/i.test(desc);
            const sell = /redemption|switch[ -]?out|withdrawal/i.test(desc);
            if (
              buy === sell ||
              (buy && signedUnits <= 0) ||
              (sell && signedUnits === 0) ||
              fee < 0 ||
              nav <= 0 ||
              price <= 0
            )
              throw Error('Unrecognized NSDL mutual fund trade direction or price.');
            const quantity = Math.abs(signedUnits);
            // NSDL lists gross trade amount and stamp duty separately. The
            // execution price, not the NAV or closing balance, establishes cost.
            const gross = Math.abs(amount);
            if (Math.abs(gross - quantity * price) > Math.max(1, gross * 0.0001))
              throw Error('NSDL transaction amount and units × price do not reconcile.');
            rows.push(
              transaction(row, {
                member: member(),
                account: scheme.account,
                kind: 'mutual_fund',
                symbol: scheme.symbol,
                name: scheme.name,
                date: dateOf(txDate),
                type: buy ? 'BUY' : 'SELL',
                quantity,
                price,
                amount: gross,
                fees: fee,
              }),
            );
          } catch (e) {
            reject(scheme.symbol, e);
          }
          continue;
        }
        const isin = line.cells.find((c) => /^IN[A-Z0-9]{10}$/.test(c.s))?.s;
        if (!isin) {
          preceding = line;
          continue;
        }
        try {
          // Bond ISINs can be vertically centered on the line *after* the
          // numeric columns. Use only the immediately preceding line and
          // require the bond's explicit maturity date.
          let source = line;
          if (
            layout === 'bond' &&
            numbers(line).length === 0 &&
            preceding &&
            DATE.test(text(preceding)) &&
            Math.abs(preceding.y - line.y) < 14
          )
            source = preceding;
          preceding = undefined;
          const folioCell =
            layout === 'folio' ? source.cells.find((c) => c.x + c.w / 2 >= numbersFrom) : undefined;
          const all = numbers(source).filter((c) => c !== folioCell);
          const count = { equity: 4, bond: 4, cdsl: 5, folio: 6 }[layout];
          if (all.length !== count)
            throw Error('NSDL holding columns could not be identified unambiguously.');
          const vals = all.map((c) => numeric(c.s));
          // Descriptions wrap inside their own column. Read only contiguous
          // description cells, and never another security or subtotal.
          const continuation = page.slice(lineIndex + 1, lineIndex + 6);
          const names = [nameFrom(source)];
          for (const next of continuation) {
            const str = text(next);
            if (
              ISIN.test(str) ||
              /^(?:ISIN|Sub[ -]?Total|Grand Total|Total|DP ID|Demat Account|Mutual Fund)/i.test(str)
            )
              break;
            const name = next.cells
              .filter(
                (c) =>
                  c.x >= (layout === 'bond' ? 80 : 75) &&
                  c.x + c.w / 2 < numbersFrom &&
                  !N.test(c.s) &&
                  !DATE.test(c.s),
              )
              .map((c) => c.s)
              .join(' ');
            if (!name) break;
            names.push(name);
          }
          const label = names.filter(Boolean).join(' ').slice(0, 200) || isin;
          let units: number, price: number, market: number;
          let holdingAccount = account;
          let kind = assetKind(isin, label);
          if (government && kind !== 'sgb') kind = 'custom';
          if (layout === 'folio') {
            if (!folioCell || !/^\d+(?:[-/]\d+)*$/.test(folioCell.s))
              throw Error('Unreadable mutual fund folio.');
            holdingAccount = `Folio ${folioCell.s}`;
            [units, , , price, market] = vals;
            kind = 'mutual_fund';
          } else if (layout === 'equity') {
            [, units, price, market] = vals;
          } else if (layout === 'bond') {
            [units, , price, market] = vals;
            kind = kind === 'sgb' ? 'sgb' : 'custom';
          } else {
            // Current balance is the total. Free, locked, pledged and other
            // sub-balances appear on continuation lines and are not added.
            [units, , , price, market] = vals;
          }
          if (!holdingAccount) throw Error('Missing NSDL DP ID and client ID.');
          if (
            units < 0 ||
            price < 0 ||
            market < 0 ||
            Math.abs(units * price - market) > Math.max(2, market * 0.005)
          )
            throw Error('Reported NSDL units, price and market value do not reconcile.');
          rows.push(
            balanceRow(
              row,
              {
                member: member(),
                account: holdingAccount,
                kind,
                symbol: isin,
                date,
                units,
              },
              label,
              price,
            ),
          );
        } catch (e) {
          reject(isin, e);
        }
        continue;
      }
      recognized = true;
      preceding = undefined;
      // Locate the leftmost numeric column using the actual header cell.
      const first = line.cells.find((c) =>
        (layout === 'folio'
          ? /Folio No/i
          : layout === 'cdsl'
            ? /Current Bal/i
            : layout === 'bond'
              ? /No\. of/i
              : layout === 'trade'
                ? /^Amount$/i
                : /Face Value/i
        ).test(c.s),
      );
      if (!first) {
        layout = null;
        continue;
      }
      const previous = line.cells[line.cells.indexOf(first) - 1];
      numbersFrom = previous ? (previous.x + previous.w + first.x) / 2 : first.x;
    }
  }
  if (!recognized) return null;
  if (!rows.some((r) => r.status === 'new'))
    throw Error(
      'NSDL CAS tables were recognized, but no rows passed validation. Check the statement date, selected family member and supported table columns.',
    );
  // Account and folio IDs are authoritative for multi-account statements.
  if (options.account?.trim())
    warnings.add(
      'NSDL uses the DP/client IDs and individual folio numbers printed in the statement; the optional account override is ignored.',
    );
  return { format: 'NSDL e-CAS', rows, warnings: [...warnings] };
}
export function parseCasLines(
  lines: string[],
  state: Snapshot,
  options: ImportOptions,
  pages?: PdfTextRow[][],
): Statement {
  const content = lines.join('\n');
  const mf = /CAMS|KFINTECH|KARVY|Folio No|Folio Number/i.test(content);
  const demat = /NSDL|CDSL|DEMAT ACCOUNT/i.test(content);
  if (!mf && !demat)
    throw Error(
      'This PDF does not look like a CAMS, KFintech, NSDL or CDSL consolidated account statement.',
    );
  const rows: StatementRow[] = [];
  const warnings = new Set<string>();
  let folio = '',
    pan = '',
    symbol = '',
    name = '',
    account = '',
    date = '',
    closing: number | undefined,
    nav: number | undefined,
    navDate = '',
    opening = 0,
    schemeRow = 0;
  const summary =
    /Consolidated Account Summary/i.test(content) ||
    (/\bFolio\b.*\bISIN\b.*\bScheme\b/i.test(content) && !/Opening Unit Balance/i.test(content));
  const documentPan = content.match(/\bPAN\s*[:\-]?\s*([A-Z]{5}\d{4}[A-Z])\b/)?.[1];
  const period = content.match(
    new RegExp(`(${DATE.source})\\s+(?:to|To|TO|[-–])\\s+(${DATE.source})`),
  );
  const asOn = content.match(
    new RegExp(`(?:As on|as of|statement date|valuation date)\\s*[:]?\\s*(${DATE.source})`, 'i'),
  );
  try {
    date = dateOf(period?.[2] || asOn?.[1] || '');
  } catch {}
  if (pages && /NSDL|National Securities Depository/i.test(content)) {
    const nsdl = parseNsdlPages(pages, state, options, date, documentPan);
    if (nsdl) return nsdl;
  }
  let lastTrade: StatementRow | undefined;
  function flush() {
    if (!symbol) return;
    if (opening > 0)
      warnings.add(
        'This detailed CAS has an opening unit balance. Import older transactions to establish the missing acquisition lots.',
      );
    if (closing !== undefined) {
      try {
        rows.push(
          balanceRow(
            schemeRow,
            {
              member: memberFor(state, options, pan || documentPan),
              account,
              kind: 'mutual_fund',
              symbol,
              date: navDate || date,
              units: closing,
            },
            name,
            nav,
          ),
        );
      } catch (e) {
        rows.push(status(schemeRow, (e as Error).message));
      }
    }
    closing = undefined;
    nav = undefined;
    navDate = '';
    opening = 0;
    symbol = '';
    lastTrade = undefined;
  }
  for (const [i, raw] of lines.entries()) {
    const line = raw.replace(/\s+/g, ' ').trim();
    const row = i + 1;
    if (!line) continue;
    const f = line.match(/Folio\s*(?:No\.?|Number)?\s*:\s*([\d-]+(?:\s*\/\s*[\d-]+)?)/i);
    if (f) {
      flush();
      folio = f[1].replace(/\s/g, '');
      pan = line.match(PAN)?.[0] || documentPan || '';
      account = accountFor({ member: options.member }, `Folio ${folio}`);
      continue;
    }
    if (summary && mf) {
      const m = line.match(
        new RegExp(
          `^([\\d-]+(?:\\s*\\/\\s*[\\d-]+)?)\\s+(IN[A-Z0-9]{10})\\s+(.+?)\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${DATE.source})\\s+(${NUMBER})\\s+(${NUMBER})(?:\\s+.*)?$`,
        ),
      );
      if (m) {
        try {
          const units = numeric(m[5]);
          rows.push(
            balanceRow(
              row,
              {
                member: memberFor(state, options, documentPan),
                account: accountFor({ member: options.member }, `Folio ${m[1].replace(/\s/g, '')}`),
                kind: 'mutual_fund',
                symbol: m[2],
                date: dateOf(m[6]),
                units,
              },
              m[3],
              numeric(m[7]),
            ),
          );
        } catch (e) {
          rows.push(status(row, (e as Error).message));
        }
        continue;
      }
    }
    if (folio && line.match(ISIN) && /ISIN\s*:/i.test(line)) {
      flush();
      symbol = line.match(ISIN)![0];
      name = line
        .split(/\s*-?\s*ISIN\s*:/i)[0]
        .replace(/^\w+-/, '')
        .trim();
      schemeRow = row;
      continue;
    }
    if (symbol) {
      const open = line.match(new RegExp(`Opening (?:Unit )?Balance\\s*:\\s*(${NUMBER})`, 'i'));
      if (open) {
        opening = numeric(open[1]);
        continue;
      }
      const close = line.match(new RegExp(`Closing (?:Unit )?Balance\\s*:\\s*(${NUMBER})`, 'i'));
      if (close) {
        closing = numeric(close[1]);
        continue;
      }
      const n = line.match(
        new RegExp(`NAV on\\s+(${DATE.source})\\s*:\\s*(?:INR|Rs\\.?|₹)?\\s*(${NUMBER})`, 'i'),
      );
      if (n) {
        navDate = dateOf(n[1]);
        nav = numeric(n[2]);
        continue;
      }
      const tx = line.match(new RegExp(`^(${DATE.source})\\s+(.+)$`));
      if (!tx) continue;
      const txDate = dateOf(tx[1]);
      const detail = tx[2];
      if (/stamp duty|\bSTT\b|transaction charge/i.test(detail)) {
        const q = detail.match(new RegExp(`(${NUMBER})$`));
        if (lastTrade?.draft && lastTrade.draft.date === txDate && q) {
          lastTrade.draft.fees = round(lastTrade.draft.fees + Math.abs(numeric(q[1])));
        } else warnings.add('A standalone fee row could not be linked to a transaction.');
        continue;
      }
      try {
        const m = detail.match(numTail);
        const member = memberFor(state, options, pan || documentPan);
        if (!m) {
          if (/dividend|IDCW payout/i.test(detail)) {
            const q = detail.match(new RegExp(`(${NUMBER})$`));
            if (!q) throw Error('Dividend amount unavailable.');
            const item = transaction(row, {
              member,
              account,
              kind: 'mutual_fund',
              symbol,
              name,
              date: txDate,
              type: 'DIVIDEND',
              amount: Math.abs(numeric(q[1])),
              quantity: 0,
              price: 0,
            });
            rows.push(item);
            lastTrade = item;
            continue;
          }
          throw Error('Could not identify transaction amount, units, NAV and balance.');
        }
        const desc = m[1];
        const amount = Math.abs(numeric(m[2])),
          units = numeric(m[3]),
          price = Math.abs(numeric(m[4]));
        if (/segregat|merger|split|reversal|transmission|bonus|consolidation/i.test(desc)) {
          rows.push(status(row, 'Corporate action or reversal requires manual review.', 'skipped'));
          continue;
        }
        const type =
          units < 0
            ? 'SELL'
            : /redemption|switch[ -]?out|withdrawal/i.test(desc)
              ? 'SELL'
              : /purchase|investment|SIP|switch[ -]?in|allotment|reinvest/i.test(desc)
                ? 'BUY'
                : null;
        if (!type) throw Error('Unknown mutual fund transaction type.');
        if ((type === 'SELL' && units > 0) || (type === 'BUY' && units <= 0))
          throw Error('Transaction description and units disagree.');
        const item = transaction(row, {
          member,
          account,
          kind: 'mutual_fund',
          symbol,
          name,
          date: txDate,
          type,
          amount,
          quantity: Math.abs(units),
          price,
          fees: 0,
        });
        rows.push(item);
        lastTrade = item;
      } catch (e) {
        rows.push(status(row, (e as Error).message));
      }
    }
  }
  flush();
  if (summary && mf)
    warnings.add(
      'Summary CAS imports reported unit balances and NAVs, not acquisition lots. Import a detailed CAS for transaction history.',
    );
  // Demat CAS holdings: accept only clearly labelled ISIN / security / quantity / price / value tables.
  if (demat && !rows.length) {
    let dematAccount = '',
      hasHeader = false;
    for (const [i, raw] of lines.entries()) {
      const line = raw.replace(/\s+/g, ' ').trim();
      const acct = line.match(/\b(?:IN\d{14}|\d{16})\b/);
      if (acct && /DP ID|Client ID|BO ID|Demat|Account/i.test(line)) dematAccount = acct[0];
      const pair = line.match(/\b(IN\d{6})\s+([0-9]{8})\b/);
      if (pair) dematAccount = pair[1] + pair[2];
      if (
        /ISIN/i.test(line) &&
        /quantity|balance|units/i.test(line) &&
        /value/i.test(line) &&
        /price|rate|NAV/i.test(line)
      )
        hasHeader = true;
      if (!hasHeader || !dematAccount) continue;
      const m = line.match(
        new RegExp(`^(IN[A-Z0-9]{10})\\s+(.+?)\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})$`),
      );
      if (!m) continue;
      try {
        const units = numeric(m[3]),
          price = numeric(m[4]),
          value = numeric(m[5]);
        if (Math.abs(units * price - value) > Math.max(2, value * 0.005))
          throw Error('Reported quantity, price and market value do not reconcile.');
        rows.push(
          balanceRow(
            i + 1,
            {
              member: memberFor(state, options, documentPan),
              account: accountFor(options, `Demat ${dematAccount}`),
              kind: assetKind(m[1], m[2]),
              symbol: m[1],
              date,
              units,
            },
            m[2],
            price,
          ),
        );
      } catch (e) {
        rows.push(status(i + 1, (e as Error).message));
      }
    }
    warnings.add(
      'Demat CAS imports reported holdings for valuation and reconciliation; import broker tradebooks for acquisition and sale costs.',
    );
  }
  if (!rows.length)
    throw Error(
      demat
        ? 'No readable NSDL/CDSL holding rows. The PDF opened, but its table layout was not recognized. Choose a text-based holdings statement or a supported depository export.'
        : 'No readable mutual fund rows. Use a detailed text-based CAMS/KFintech CAS. Scanned or unfamiliar layouts are not supported.',
    );
  return {
    format: mf ? (summary ? 'Mutual fund summary CAS' : 'Mutual fund detailed CAS') : 'Demat CAS',
    rows: rows.map((r, i) => ({ ...r, row: i + 1 })),
    warnings: [...warnings],
  };
}

export function parseDelimited(
  text: string,
  filename: string,
  state: Snapshot,
  options: ImportOptions,
): Statement {
  text = text.replace(/^\uFEFF/, '');
  if (/^01~/m.test(text)) return parseDpc9(text, state, options);
  const rows = readCsv(text);
  if (rows[0]?.map(norm).includes('event_type') && rows[0]?.map(norm).includes('trade_date'))
    return {
      format: 'Chavanni CSV',
      rows: previewCsv(text, state.members, state.entries, options.member),
      warnings: [],
    };
  if (
    rows.some(
      (c) => c.map(norm).includes('debit_credit') || c.map(norm).includes('total_holding_quantity'),
    ) &&
    /CDSL|Central Depository Services|BO ID/i.test(text)
  )
    return parseCdslCsv(rows, state, options);
  return parseTradebook([rows], state, options, filename);
}
