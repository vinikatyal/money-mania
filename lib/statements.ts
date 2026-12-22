import { readCsv, previewCsv } from './csv.ts';
import { validateDraft } from './ledger.ts';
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
} from './model.ts';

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
  if (/\bSGB\b|sovereign gold bond/i.test(name)) return 'sgb';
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
    balance: b,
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
      'Depository movements do not establish acquisition costs. Holdings are recorded for reconciliation; import the corresponding broker tradebook to populate the ledger.',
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
export function parseCasLines(lines: string[], state: Snapshot, options: ImportOptions): Statement {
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
      'Demat CAS imports holdings for reconciliation only; import broker tradebooks for acquisition and sale costs.',
    );
  }
  if (!rows.length)
    throw Error(
      'No readable statement rows. Use a detailed text-based CAMS/KFintech CAS or a supported CDSL export. Scanned or unfamiliar layouts are not supported.',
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
