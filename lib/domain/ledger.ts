import {
  type Balance,
  type Draft,
  type Entry,
  type Gain,
  type Holding,
  type Issue,
  type Kind,
  type Quote,
  eventTypes,
  fixed,
  isDate,
  keyOf,
  kinds,
  quoteKey,
  round,
  today,
} from './model.ts';
const inflows = new Set(['BUY', 'OPENING_LOT', 'CONTRIBUTION', 'SGB_ISSUE']);
const outflows = new Set(['SELL', 'WITHDRAWAL', 'REDEMPTION']);
export function validateDraft(input: unknown): Draft {
  if (!input || typeof input !== 'object') throw Error('Transaction must be an object.');
  const o = input as Record<string, unknown>;
  const str = (name: string, max = 200) => {
    const v = typeof o[name] === 'string' ? (o[name] as string).trim() : '';
    if (!v || v.length > max) throw Error(`${name} is missing or too long.`);
    return v;
  };
  const num = (name: string, def = 0) => {
    const raw = o[name];
    const v = raw === undefined || raw === '' ? def : Number(raw);
    if ((typeof raw === 'object' && raw !== null) || !Number.isFinite(v) || v < 0 || v > 1e12)
      throw Error(`Invalid ${name}.`);
    return v;
  };
  const kind = str('kind') as Kind,
    type = str('type') as Draft['type'],
    date = str('date');
  if (!kinds.includes(kind) || !eventTypes.includes(type))
    throw Error('Unsupported asset or event type.');
  if (!isDate(date) || date > today())
    throw Error('Enter a valid date that is not in the future (IST).');
  let quantity = num('quantity'),
    price = num('price'),
    amount = num('amount'),
    fees = num('fees');
  if (!amount) amount = round(quantity * price);
  const corporate = type === 'SPLIT' || type === 'BONUS';
  if (
    corporate &&
    (!['equity', 'etf'].includes(kind) || quantity <= 0 || amount !== 0 || fees !== 0)
  )
    throw Error(
      'Corporate actions require shares, positive units or ratio, and zero amount and fees.',
    );
  if (!corporate && !(amount > 0)) throw Error('Transaction amount must be greater than zero.');
  if (fixed(kind)) {
    if (!['OPENING_LOT', 'CONTRIBUTION', 'WITHDRAWAL', 'INTEREST'].includes(type))
      throw Error(
        'Cash-balance assets support contribution, opening balance, withdrawal and interest.',
      );
    quantity = amount;
    price = 1;
  } else if (inflows.has(type) || outflows.has(type)) {
    if (quantity <= 0) throw Error('Quantity must be greater than zero.');
    if (!price) price = amount / quantity;
    if (Math.abs(quantity * price - amount) > Math.max(1, amount * 0.0001))
      throw Error('Amount must match quantity × price. Enter fees separately.');
  }
  if (outflows.has(type) && fees > amount) throw Error('Fees cannot exceed sale proceeds.');
  return {
    member: str('member', 80),
    account: str('account'),
    kind,
    symbol: str('symbol', 80).toUpperCase(),
    name: str('name'),
    date,
    type,
    quantity,
    price,
    amount: round(amount),
    fees: round(fees),
  };
}
export function replay(entries: Entry[], quotes: Quote[], asOf = '9999-12-31') {
  const positions = new Map<string, Holding>(),
    gains: Gain[] = [],
    issues: Issue[] = [],
    income: Entry[] = [];
  const prices = new Map<string, Quote>();
  const adjusted = new Map<string, string>();
  for (const e of entries)
    if (
      e.date <= asOf &&
      ['SPLIT', 'BONUS'].includes(e.type) &&
      (adjusted.get(keyOf(e)) ?? '') < e.date
    )
      adjusted.set(keyOf(e), e.date);
  for (const q of quotes.filter((q) => q.date <= asOf).sort((a, b) => a.date.localeCompare(b.date)))
    prices.set(quoteKey(q.kind, q.symbol), q);
  const order = (a: Entry, b: Entry) =>
    a.date.localeCompare(b.date) ||
    Number(!['SPLIT', 'BONUS'].includes(a.type)) - Number(!['SPLIT', 'BONUS'].includes(b.type)) ||
    Number(outflows.has(a.type)) - Number(outflows.has(b.type)) ||
    a.id.localeCompare(b.id);
  for (const e of [...entries].filter((e) => e.date <= asOf).sort(order)) {
    const key = keyOf(e);
    let p = positions.get(key);
    if (!p) {
      p = {
        key,
        symbol: e.symbol,
        name: e.name,
        member: e.member,
        account: e.account,
        kind: e.kind,
        units: 0,
        cost: 0,
        price: null,
        priceDate: null,
        value: null,
        gain: null,
        lots: [],
      };
      positions.set(key, p);
    }
    if (e.type === 'SPLIT') {
      for (const lot of p.lots) lot.units *= e.quantity;
      continue;
    }
    if (e.type === 'BONUS') {
      p.lots.push({ id: e.id, date: e.date, units: e.quantity, cost: 0 });
      continue;
    }
    if (e.type === 'DIVIDEND' || e.type === 'INTEREST') {
      income.push(e);
      if (!(fixed(e.kind) && e.type === 'INTEREST')) continue;
    }
    if (inflows.has(e.type) || (fixed(e.kind) && e.type === 'INTEREST')) {
      p.lots.push({ id: e.id, date: e.date, units: e.quantity, cost: round(e.amount + e.fees) });
      continue;
    }
    if (!outflows.has(e.type)) continue;
    let remaining = e.quantity;
    for (const lot of p.lots) {
      if (remaining < 1e-8) break;
      if (lot.units < 1e-8) continue;
      const units = Math.min(lot.units, remaining),
        cost = round((lot.cost * units) / lot.units),
        proceeds = round(((e.amount - e.fees) * units) / e.quantity);
      if (!fixed(e.kind))
        gains.push({
          entry: e.id,
          name: e.name,
          symbol: e.symbol,
          kind: e.kind,
          member: e.member,
          date: e.date,
          acquired: lot.date,
          units,
          proceeds,
          cost,
          gain: round(proceeds - cost),
          days: Math.round((Date.parse(e.date) - Date.parse(lot.date)) / 86400000),
        });
      lot.units -= units;
      lot.cost = round(lot.cost - cost);
      remaining -= units;
    }
    if (remaining > 1e-7)
      issues.push({
        entry: e.id,
        name: e.name,
        reason: 'Disposal units have no recorded acquisition; gains excluded for unmatched units.',
        units: remaining,
        member: e.member,
        kind: e.kind,
      });
    p.lots = p.lots.filter((l) => l.units > 1e-8);
  }
  for (const p of positions.values()) {
    p.units = p.lots.reduce((s, l) => s + l.units, 0);
    p.cost = round(p.lots.reduce((s, l) => s + l.cost, 0));
    const candidate = prices.get(quoteKey(p.kind, p.symbol));
    const q = candidate && candidate.date >= (adjusted.get(p.key) ?? '') ? candidate : undefined;
    p.price = fixed(p.kind) ? 1 : (q?.price ?? null);
    p.priceDate = fixed(p.kind) ? null : (q?.date ?? null);
    p.value = p.price === null ? null : round(p.units * p.price);
    p.gain = p.value === null || p.cost === null ? null : round(p.value - p.cost);
  }
  return { holdings: [...positions.values()].filter((h) => h.units > 1e-8), gains, issues, income };
}

/**
 * Portfolio valuations may use a declared closing balance even when its
 * acquisition history is incomplete. This is separate from FIFO replay:
 * never create synthetic lots, double-count a reported balance and trades,
 * or calculate profit using unknown acquisition costs.
 */
export function portfolioHoldings(
  entries: Entry[],
  quotes: Quote[],
  balances: Balance[],
  asOf = '9999-12-31',
  ledger = replay(entries, quotes, asOf),
): Holding[] {
  const holdings = new Map(ledger.holdings.map((h) => [h.key, h]));
  const latest = new Map<string, Balance>();
  const priceMap = new Map<string, Quote>();
  const entriesByKey = new Map<string, Entry[]>();
  for (const e of entries) {
    if (e.date > asOf) continue;
    const key = keyOf(e);
    const list = entriesByKey.get(key) ?? [];
    list.push(e);
    entriesByKey.set(key, list);
  }
  for (const q of quotes) {
    const key = quoteKey(q.kind, q.symbol);
    if (q.date <= asOf && (!priceMap.has(key) || priceMap.get(key)!.date <= q.date))
      priceMap.set(key, q);
  }
  for (const b of balances) {
    const key = keyOf(b);
    if (b.date <= asOf && (!latest.has(key) || latest.get(key)!.date <= b.date)) latest.set(key, b);
  }
  for (const [key, b] of latest) {
    const related = entriesByKey.get(key) ?? [];
    const recorded = holdings.get(key);
    const atStatement = replay(related, [], b.date);
    const recordedThen = atStatement.holdings[0]?.units ?? 0;
    // Closing balance includes same-day transactions. Only later explicitly
    // recorded unit movements change the statement-reported position.
    let units = b.units;
    for (const e of related) {
      if (e.date <= b.date) continue;
      if (e.type === 'SPLIT') units *= e.quantity;
      else if (e.type === 'BONUS') units += e.quantity;
      else if (inflows.has(e.type) || (fixed(e.kind) && e.type === 'INTEREST')) units += e.quantity;
      else if (outflows.has(e.type)) units -= e.quantity;
    }
    if (units <= 1e-8) {
      holdings.delete(key);
      continue;
    }
    const reconciled =
      recorded &&
      Math.abs(recordedThen - b.units) < 1e-6 &&
      Math.abs(recorded.units - units) < 1e-6 &&
      !ledger.issues.some((issue) => related.some((e) => e.id === issue.entry));
    if (reconciled) continue;
    const adjustmentDate = related
      .filter((e) => ['SPLIT', 'BONUS'].includes(e.type))
      .reduce((date, e) => (e.date > date ? e.date : date), '');
    const candidate = priceMap.get(quoteKey(b.kind, b.symbol));
    const q = candidate && candidate.date >= adjustmentDate ? candidate : undefined;
    const price = fixed(b.kind) ? 1 : (q?.price ?? null);
    holdings.set(key, {
      key,
      symbol: b.symbol,
      member: b.member,
      account: b.account,
      kind: b.kind,
      name: b.name || recorded?.name || (b.kind === 'sgb' ? 'Sovereign Gold Bond' : b.symbol),
      units,
      cost: null,
      statementDate: b.date,
      price,
      priceDate: fixed(b.kind) ? null : (q?.date ?? null),
      value: price === null ? null : round(units * price),
      gain: null,
      lots: recorded?.lots ?? [],
    });
  }
  return [...holdings.values()];
}
