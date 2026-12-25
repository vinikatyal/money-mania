import { validateNpsScheme, validateNpsSchemes } from './nps.ts';
import { validateTarget } from './allocation-targets.ts';
import {
  FINANCE_KEY,
  financeFromMetadata,
  validateDeposit,
  validateDisclosure,
  validateFinance,
  actionBaseline,
  proposalEntry,
  financeAlerts,
  type Proposal,
} from './finance.ts';
import { portfolioHoldings } from './ledger.ts';
// Browser-safe ledger engine. Every mutation runs on an isolated copy before persistence.
import { previewCsv } from '../statements/csv.ts';
import { classifyStatement, type Statement } from '../statements/statements.ts';
import { validateDraft } from './ledger.ts';
import {
  eventTypes,
  keyOf,
  quoteKey as assetQuoteKey,
  isDate,
  kinds,
  today,
  type Balance,
  type Batch,
  type Draft,
  type Entry,
  type Member,
  type Quote,
  type Snapshot,
} from './model.ts';
import sample from './sample-ledger.json' with { type: 'json' };

type Tables = {
  members: Member[];
  entries: Entry[];
  reversals: { id: string; entry: string; created: string }[];
  batches: Batch[];
  quotes: Quote[];
  balances: Balance[];
  batch_balances: { batch: string; balance: string }[];
  batch_quotes: (Quote & { batch: string })[];
  metadata: { key: string; value: string }[];
};
export type Ledger = { version: 1; tables: Tables };
export function emptyLedger(): Ledger {
  return {
    version: 1,
    tables: {
      members: [],
      entries: [],
      reversals: [],
      batches: [],
      quotes: [],
      balances: [],
      batch_balances: [],
      batch_quotes: [],
      metadata: [],
    },
  };
}
export function sampleLedger(): Ledger {
  return structuredClone(sample) as Ledger;
}
const id = () => crypto.randomUUID();
const dateSort = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);
const quoteKey = (q: Quote) => JSON.stringify([q.symbol, q.kind, q.date]);
export function ledgerSnapshot(ledger: Ledger): Snapshot {
  const t = ledger.tables;
  const reversed = new Set(t.reversals.map((r) => r.entry));
  const batches = new Map(t.batches.map((b) => [b.id, b]));
  const quoteMap = new Map<string, Quote>();
  const importedQuotes = t.batch_quotes
    .filter((q) => !batches.get(q.batch)?.undone)
    .sort(
      (a, b) =>
        (batches.get(a.batch)?.created || '').localeCompare(batches.get(b.batch)?.created || '') ||
        a.batch.localeCompare(b.batch),
    );
  for (const { batch, ...quote } of importedQuotes) quoteMap.set(quoteKey(quote), quote);
  for (const quote of t.quotes) quoteMap.set(quoteKey(quote), quote);
  const balanceBatch = new Map(t.batch_balances.map((r) => [r.balance, r.batch]));
  return {
    finance: financeFromMetadata(t.metadata),
    members: [...t.members].sort((a, b) => a.name.localeCompare(b.name)),
    entries: t.entries
      .filter((e) => !reversed.has(e.id))
      .sort((a, b) => dateSort(a, b) || a.id.localeCompare(b.id)),
    quotes: [...quoteMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
    batches: [...t.batches].sort(
      (a, b) => b.created.localeCompare(a.created) || b.id.localeCompare(a.id),
    ),
    balances: t.balances
      .filter((b) => !batches.get(balanceBatch.get(b.id) || '')?.undone)
      .sort(dateSort),
  };
}
function member(t: Tables, value: string) {
  if (!t.members.some((m) => m.id === value)) throw Error('Unknown family member.');
}
function protectApprovedActions(
  t: Tables,
  record: Pick<Entry, 'member' | 'account' | 'kind' | 'symbol' | 'date'>,
  exceptEntry?: string,
) {
  const f = financeFromMetadata(t.metadata);
  if (
    f.proposals.some(
      (p) =>
        p.status === 'approved' &&
        p.type !== 'DIVIDEND' &&
        p.entryId !== exceptEntry &&
        keyOf(p) === keyOf(record) &&
        record.date <= p.date,
    )
  )
    throw Error('Undo the approved corporate action before changing its earlier holding history.');
}
function addEntry(t: Tables, draft: Draft, batch: string | null = null, entryId = id()) {
  if (!['DIVIDEND', 'INTEREST'].includes(draft.type)) protectApprovedActions(t, draft);
  member(t, draft.member);
  if (t.entries.some((e) => e.id === entryId)) throw Error('Transaction ID already exists.');
  t.entries.push({ ...draft, id: entryId, batch });
}
function reverse(t: Tables, entry: string) {
  const existing = t.entries.find((e) => e.id === entry);
  if (!existing) throw Error('Transaction not found.');
  if (!['DIVIDEND', 'INTEREST'].includes(existing.type)) protectApprovedActions(t, existing, entry);
  if (!t.reversals.some((r) => r.entry === entry))
    t.reversals.push({ id: id(), entry, created: new Date().toISOString() });
}
function validQuote(q: Quote): Quote {
  if (
    !q ||
    typeof q.symbol !== 'string' ||
    !q.symbol.trim() ||
    !kinds.includes(q.kind) ||
    !isDate(q.date) ||
    q.date > today() ||
    !Number.isFinite(q.price) ||
    q.price <= 0 ||
    q.price > 1e12 ||
    (q.source !== undefined && !['AMFI', 'NSE'].includes(q.source))
  )
    throw Error('Invalid price or date.');
  return {
    symbol: q.symbol.trim().toUpperCase(),
    kind: q.kind,
    date: q.date,
    price: q.price,
    ...(q.source ? { source: q.source } : {}),
  };
}
function addBalance(t: Tables, b: Omit<Balance, 'id'>) {
  if (!b || typeof b !== 'object') throw Error('Invalid balance.');
  member(t, b.member);
  protectApprovedActions(t, b);
  if (
    (b.name !== undefined &&
      (typeof b.name !== 'string' || !b.name.trim() || b.name.length > 200)) ||
    typeof b.account !== 'string' ||
    !b.account.trim() ||
    typeof b.symbol !== 'string' ||
    !b.symbol.trim() ||
    !kinds.includes(b.kind) ||
    !isDate(b.date) ||
    b.date > today() ||
    !Number.isFinite(b.units) ||
    b.units < 0
  )
    throw Error('Enter a valid account, asset, date and units.');
  const balance = {
    member: b.member,
    ...(b.name ? { name: b.name.trim() } : {}),
    account: b.account.trim(),
    symbol: b.symbol.trim().toUpperCase(),
    kind: b.kind,
    date: b.date,
    units: b.units,
    id: id(),
  };
  t.balances.push(balance);
  return balance.id;
}
function batch(t: Tables, filename: string, count: number) {
  const row = {
    id: id(),
    filename: filename.slice(0, 200),
    created: new Date().toISOString(),
    count,
    undone: 0,
  };
  t.batches.push(row);
  return row.id;
}
export function applyStatement(
  ledger: Ledger,
  statement: Statement,
  filename: string,
  acknowledgeSkipped = false,
) {
  const t = ledger.tables;
  const classified = classifyStatement(statement, ledgerSnapshot(ledger));
  if (classified.rows.some((r) => r.status === 'invalid'))
    throw Error('Resolve invalid rows before importing.');
  if (classified.rows.some((r) => r.status === 'skipped') && !acknowledgeSkipped)
    throw Error('Acknowledge the skipped rows before importing.');
  const fresh = classified.rows.filter(
    (r) => r.status === 'new' && (r.draft || r.balance || r.quote),
  );
  if (!fresh.length) throw Error('No new transactions or balances.');
  const batchId = batch(t, filename, fresh.length);
  for (const row of fresh) {
    if (row.draft) addEntry(t, row.draft, batchId);
    if (row.balance) t.batch_balances.push({ batch: batchId, balance: addBalance(t, row.balance) });
    if (row.quote) {
      const quote = validQuote(row.quote);
      if (t.batch_quotes.some((q) => q.batch === batchId && quoteKey(q) === quoteKey(quote)))
        throw Error('Duplicate statement quote.');
      t.batch_quotes.push({ ...quote, batch: batchId });
    }
  }
}
export function applyAction(ledger: Ledger, body: Record<string, unknown>) {
  const t = ledger.tables;
  const finance = financeFromMetadata(t.metadata);
  const saveFinance = () => {
    validateFinance(finance);
    t.metadata = t.metadata.filter((m) => m.key !== FINANCE_KEY);
    t.metadata.push({ key: FINANCE_KEY, value: JSON.stringify(finance) });
  };
  switch (body.action) {
    case 'allocationTarget': {
      const target = validateTarget(body.target);
      if (target.member !== 'all') member(t, target.member);
      finance.targets = [
        ...(finance.targets ?? []).filter((x) => x.member !== target.member),
        target,
      ];
      saveFinance();
      break;
    }
    case 'clearAllocationTarget': {
      finance.targets = (finance.targets ?? []).filter((x) => x.member !== body.member);
      saveFinance();
      break;
    }
    case 'autoPrices': {
      if (typeof body.enabled !== 'boolean') throw Error('Invalid automatic refresh setting.');
      finance.autoPrices = body.enabled;
      saveFinance();
      break;
    }
    case 'syncPrices': {
      if (!Array.isArray(body.quotes) || body.quotes.length > 10000)
        throw Error('Invalid price batch.');
      const updates = body.quotes.map((q) => validQuote(q as Quote));
      const s = ledgerSnapshot(ledger);
      const held = new Set(
        portfolioHoldings(s.entries, s.quotes, s.balances, today()).map((h) =>
          assetQuoteKey(h.kind, h.symbol),
        ),
      );
      for (const q of updates) {
        if (
          !held.has(assetQuoteKey(q.kind, q.symbol)) ||
          !q.source ||
          (q.source === 'AMFI' ? q.kind !== 'mutual_fund' : !['equity', 'etf'].includes(q.kind)) ||
          Date.parse(today()) - Date.parse(q.date) > 7 * 86400000
        )
          throw Error('Automatic prices must be recent, sourced and match an open holding.');
      }
      for (const q of updates) {
        const key = assetQuoteKey(q.kind, q.symbol);
        // Re-check the latest vault so another update cannot overwrite a manual or newer quote.
        if (
          [...s.quotes, ...t.quotes].some(
            (old) => assetQuoteKey(old.kind, old.symbol) === key && old.date >= q.date,
          )
        )
          continue;
        t.quotes.push(q);
      }
      break;
    }

    case 'npsScheme':
    case 'npsRecord': {
      const scheme = validateNpsScheme(body.scheme);
      member(t, scheme.member);
      const schemes = [
        ...(finance.npsSchemes ?? []).filter((s) => keyOf(s) !== keyOf(scheme)),
        scheme,
      ];
      validateNpsSchemes(schemes);
      if (body.action === 'npsRecord') {
        const record = body.record as {
          mode: string;
          date: string;
          units: number;
          nav: number;
          amount: number;
          fees: number;
        };
        if (!record || !['CONTRIBUTION', 'WITHDRAWAL', 'balance', 'nav'].includes(record.mode))
          throw Error('Choose a contribution, withdrawal, statement balance or NAV.');
        const quote = validQuote({
          kind: 'nps',
          symbol: scheme.symbol,
          date: record.date,
          price: record.nav,
        });
        if (record.mode === 'balance') {
          if (!Number.isFinite(record.units) || record.units < 0 || record.units > 1e12)
            throw Error('Enter valid closing units.');
          addBalance(t, { ...scheme, date: record.date, units: record.units });
        } else if (record.mode !== 'nav') {
          const draft = validateDraft({
            ...scheme,
            date: record.date,
            type: record.mode,
            quantity: record.units,
            price: record.nav,
            amount: record.amount,
            fees: record.fees,
          });
          addEntry(t, draft);
        }
        t.quotes = t.quotes.filter((old) => quoteKey(old) !== quoteKey(quote));
        t.quotes.push(quote);
      }
      finance.npsSchemes = schemes;
      saveFinance();
      break;
    }
    case 'deposit': {
      const d = validateDeposit(body.deposit);
      member(t, d.member);
      const opened = t.entries
        .filter((e) => keyOf(e) === keyOf(d))
        .map((e) => e.date)
        .sort()[0];
      if (d.maturityDate && opened && d.maturityDate < opened)
        throw Error('Maturity cannot precede the opening date.');
      if (body.opening) {
        if (
          t.entries.some((e) => keyOf(e) === keyOf(d)) ||
          t.balances.some((b) => keyOf(b) === keyOf(d))
        )
          throw Error(
            'This deposit already has records. Edit its details or add a transaction instead.',
          );
        const opening = body.opening as { date: string; amount: number };
        if (d.maturityDate && d.maturityDate < opening.date)
          throw Error('Maturity cannot precede the opening date.');
        addEntry(
          t,
          validateDraft({ ...d, ...opening, type: 'CONTRIBUTION', quantity: 0, price: 1, fees: 0 }),
        );
      }
      finance.deposits = finance.deposits.filter((x) => keyOf(x) !== keyOf(d));
      finance.deposits.push(d);
      saveFinance();
      break;
    }
    case 'disclosure': {
      const d = validateDisclosure(body.disclosure);
      finance.disclosures = finance.disclosures.filter(
        (x) => !(x.kind === d.kind && x.symbol === d.symbol && x.date === d.date),
      );
      finance.disclosures.push(d);
      saveFinance();
      break;
    }
    case 'propose': {
      const input = body.proposal as Proposal;
      const s = ledgerSnapshot(ledger);
      const p = {
        ...input,
        id: id(),
        status: 'pending' as const,
        entryId: undefined,
        baseline: '',
      };
      member(t, p.member);
      p.baseline = actionBaseline(s, p);
      validateFinance({ ...finance, proposals: [p] });
      proposalEntry(s, p);
      if (
        finance.proposals.some(
          (x) =>
            keyOf(x) === keyOf(p) &&
            x.date === p.date &&
            (x.type === p.type || (x.type !== 'DIVIDEND' && p.type !== 'DIVIDEND')) &&
            ['pending', 'approved'].includes(x.status),
        )
      )
        throw Error('This corporate action is already pending or approved.');
      finance.proposals.push(p);
      saveFinance();
      break;
    }
    case 'review': {
      const p = finance.proposals.find((p) => p.id === body.id);
      if (!p) throw Error('Review item not found.');
      if (body.decision === 'reject' && p.status === 'pending') p.status = 'rejected';
      else if (body.decision === 'approve' && p.status === 'pending') {
        const s = ledgerSnapshot(ledger);
        if (p.baseline !== actionBaseline(s, p))
          throw Error('This holding changed. Reject this proposal and create a fresh preview.');
        const draft = proposalEntry(s, p);
        p.entryId = id();
        addEntry(t, draft, null, p.entryId);
        p.status = 'approved';
      } else if (body.decision === 'undo' && p.status === 'approved') {
        const active = ledgerSnapshot(ledger).entries;
        if (ledgerSnapshot(ledger).balances.some((b) => keyOf(b) === keyOf(p) && b.date >= p.date))
          throw Error(
            'A later closing balance depends on this action; reconcile it before undoing.',
          );
        if (active.some((e) => e.id !== p.entryId && keyOf(e) === keyOf(p) && e.date >= p.date))
          throw Error('Reverse later transactions and actions for this holding first.');
        reverse(t, p.entryId!);
        p.status = 'undone';
      } else throw Error('This review item has already changed.');
      saveFinance();
      break;
    }
    case 'dismissAlert': {
      const s = ledgerSnapshot(ledger);
      const alerts = financeAlerts(
        s,
        portfolioHoldings(s.entries, s.quotes, s.balances, today()),
        today(),
      );
      if (!alerts.some((a) => a.id === body.id)) throw Error('This alert is no longer active.');
      finance.dismissed = [...new Set([...finance.dismissed, String(body.id)])];
      saveFinance();
      break;
    }
    case 'restoreAlerts':
      finance.dismissed = [];
      saveFinance();
      break;

    case 'member': {
      const name = String(body.name || '').trim(),
        pan = String(body.pan || '')
          .trim()
          .toUpperCase();
      if (!name || name.length > 80 || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan))
        throw Error('Enter a name and a valid 10-character PAN.');
      if (t.members.some((m) => m.pan === pan))
        throw Error('A family member with this PAN already exists.');
      t.members.push({ id: id(), name, pan });
      break;
    }
    case 'entry':
      addEntry(
        t,
        validateDraft(body.entry),
        null,
        typeof body.id === 'string' ? body.id : undefined,
      );
      break;
    case 'reverse':
      if (finance.proposals.some((p) => p.entryId === body.id && p.status === 'approved'))
        throw Error('Undo this corporate action from the review inbox.');
      reverse(t, String(body.id));
      break;
    case 'price': {
      const q = validQuote(body.quote as Quote);
      t.quotes = t.quotes.filter((old) => quoteKey(old) !== quoteKey(q));
      t.quotes.push(q);
      break;
    }
    case 'balance':
      addBalance(t, body.balance as Omit<Balance, 'id'>);
      break;
    case 'undo': {
      const b = t.batches.find((b) => b.id === body.id);
      if (!b) throw Error('Import not found.');
      for (const e of t.entries.filter((e) => e.batch === b.id)) reverse(t, e.id);
      b.undone = 1;
      break;
    }
    case 'import': {
      const s = ledgerSnapshot(ledger),
        p = previewCsv(String(body.csv), s.members, s.entries, String(body.member));
      if (p.some((r) => r.status === 'invalid'))
        throw Error('Resolve invalid rows before importing.');
      const fresh = p.filter((r) => r.status === 'new' && r.draft);
      if (!fresh.length) throw Error('No new transactions.');
      const b = batch(t, String(body.filename), fresh.length);
      for (const row of fresh) addEntry(t, row.draft!, b);
      break;
    }
    default:
      throw Error('Unknown action.');
  }
  const snapshot = ledgerSnapshot(ledger);
  const activeAlerts = new Set(
    financeAlerts(
      snapshot,
      portfolioHoldings(snapshot.entries, snapshot.quotes, snapshot.balances, today()),
      today(),
    ).map((a) => a.id),
  );
  const latestFinance = snapshot.finance!;
  const dismissed = latestFinance.dismissed.filter((id) => activeAlerts.has(id));
  if (dismissed.length !== latestFinance.dismissed.length) {
    t.metadata = t.metadata.filter((m) => m.key !== FINANCE_KEY);
    t.metadata.push({ key: FINANCE_KEY, value: JSON.stringify({ ...latestFinance, dismissed }) });
  }
}

// Validate backup structure and foreign keys before it can enter the encrypted vault.
export function validateLedger(raw: unknown): Ledger {
  if (!raw || typeof raw !== 'object' || (raw as Ledger).version !== 1)
    throw Error('Unsupported ledger backup.');
  const t = (raw as Ledger).tables;
  if (!t || Object.keys(emptyLedger().tables).some((k) => !Array.isArray(t[k as keyof Tables])))
    throw Error('Invalid ledger backup tables.');
  const fail = () => {
    throw Error('Invalid ledger record in backup.');
  };
  const text = (v: unknown) => typeof v === 'string' && v.length > 0;
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const unique = <T>(rows: T[], key: (r: T) => string) => {
    const seen = new Set<string>();
    for (const r of rows) {
      if (!r || typeof r !== 'object') fail();
      const k = key(r);
      if (seen.has(k)) fail();
      seen.add(k);
    }
    return seen;
  };
  const members = unique(t.members, (r) => r.id);
  unique(t.members, (r) => r.pan);
  const batches = unique(t.batches, (r) => r.id),
    entries = unique(t.entries, (r) => r.id),
    balances = unique(t.balances, (r) => r.id);
  for (const m of t.members)
    if (!text(m.id) || !text(m.name) || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(m.pan)) fail();
  for (const b of t.batches)
    if (
      !text(b.id) ||
      typeof b.filename !== 'string' ||
      !Number.isFinite(Date.parse(b.created)) ||
      !Number.isInteger(b.count) ||
      b.count < 0 ||
      ![0, 1].includes(b.undone)
    )
      fail();
  for (const e of t.entries)
    if (
      !text(e.id) ||
      !members.has(e.member) ||
      !text(e.account) ||
      !text(e.symbol) ||
      !text(e.name) ||
      !kinds.includes(e.kind) ||
      !eventTypes.includes(e.type) ||
      !isDate(e.date) ||
      ![e.quantity, e.price, e.amount, e.fees].every(num) ||
      (e.batch !== null && !batches.has(e.batch))
    )
      fail();
  unique(t.reversals, (r) => r.id);
  unique(t.reversals, (r) => r.entry);
  for (const r of t.reversals)
    if (!text(r.id) || !entries.has(r.entry) || !Number.isFinite(Date.parse(r.created))) fail();
  unique(t.quotes, quoteKey);
  unique(t.batch_quotes, (r) => JSON.stringify([r.batch, quoteKey(r)]));
  for (const q of [...t.quotes, ...t.batch_quotes])
    if (
      !text(q.symbol) ||
      !kinds.includes(q.kind) ||
      !isDate(q.date) ||
      !num(q.price) ||
      q.price <= 0 ||
      (q.source !== undefined && !['AMFI', 'NSE'].includes(q.source))
    )
      fail();
  for (const q of t.batch_quotes) if (!batches.has(q.batch)) fail();
  for (const b of t.balances)
    if (
      !text(b.id) ||
      !members.has(b.member) ||
      !text(b.account) ||
      (b.name !== undefined && (!text(b.name) || b.name.length > 200)) ||
      !text(b.symbol) ||
      !kinds.includes(b.kind) ||
      !isDate(b.date) ||
      !num(b.units)
    )
      fail();
  unique(t.batch_balances, (r) => r.balance);
  for (const r of t.batch_balances) if (!balances.has(r.balance) || !batches.has(r.batch)) fail();
  unique(t.metadata, (r) => r.key);
  for (const r of t.metadata) if (!text(r.key) || typeof r.value !== 'string') fail();
  const finance = financeFromMetadata(t.metadata);
  for (const target of finance.targets ?? [])
    if (target.member !== 'all' && !members.has(target.member)) fail();
  for (const s of finance.npsSchemes ?? []) if (!members.has(s.member)) fail();
  for (const d of finance.deposits) if (!members.has(d.member)) fail();
  for (const p of finance.proposals) {
    if (!members.has(p.member) || (p.entryId && !entries.has(p.entryId))) fail();
    if (p.entryId) {
      const entry = t.entries.find((e) => e.id === p.entryId)!;
      if (keyOf(entry) !== keyOf(p) || entry.type !== p.type || entry.date !== p.date) fail();
      const reversed = t.reversals.some((r) => r.entry === p.entryId);
      if ((p.status === 'approved' && reversed) || (p.status === 'undone' && !reversed)) fail();
    }
  }
  return structuredClone(raw) as Ledger;
}
