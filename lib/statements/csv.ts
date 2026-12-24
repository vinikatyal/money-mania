import { validateDraft } from '../domain/ledger.ts';
import { type Entry, fingerprint, type Member } from '../domain/model.ts';
export function readCsv(text: string): string[][] {
  const rows: string[][] = [],
    row: string[] = [];
  let field = '',
    quoted = false,
    closed = false;
  const endField = () => {
    row.push(field.trim());
    field = '';
    closed = false;
  };
  const endRow = () => {
    endField();
    if (row.some(Boolean)) rows.push([...row]);
    row.length = 0;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += c;
      continue;
    }
    if (c === '"') {
      if (field.trim() || closed) throw Error('Unexpected quote in CSV.');
      quoted = true;
      continue;
    }
    if (c === ',') {
      endField();
      continue;
    }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endRow();
      continue;
    }
    if (closed && c !== ' ' && c !== '\t') throw Error('Unexpected character after quoted field.');
    field += c;
  }
  if (quoted) throw Error('Unclosed quoted CSV field.');
  if (field || row.length) endRow();
  return rows;
}
export function previewCsv(
  text: string,
  members: Member[],
  entries: Entry[],
  defaultMember: string,
) {
  if (text.length > 2_000_000) throw Error('CSV exceeds 2 MB.');
  const [header, ...rows] = readCsv(text.replace(/^\uFEFF/, ''));
  if (!header || !rows.length) throw Error('CSV must include a header and transactions.');
  if (rows.length > 5000) throw Error('Maximum 5,000 rows per import.');
  const h = header.map((x) => x.toLowerCase());
  if (new Set(h).size !== h.length) throw Error('Duplicate CSV column names.');
  if (!h.includes('trade_date') || !h.includes('event_type'))
    throw Error('Expected Chavanni CSV columns: trade_date and event_type.');
  const known = new Map<string, number>(),
    counts = new Map<string, number>();
  for (const e of entries) known.set(fingerprint(e), (known.get(fingerprint(e)) ?? 0) + 1);
  return rows.map((cells, i) => {
    try {
      if (cells.length !== h.length) throw Error('Wrong number of columns.');
      const o = Object.fromEntries(h.map((k, j) => [k, cells[j]]));
      let member = defaultMember;
      if (o.pan) {
        const m = members.find((x) => x.pan.toUpperCase() === o.pan.toUpperCase());
        if (!m) throw Error('PAN not found. Add the family member in Settings first.');
        member = m.id;
      }
      if (!members.some((m) => m.id === member)) throw Error('Choose a family member.');
      const kind = (o.kind || 'equity').toLowerCase();
      const draft = validateDraft({
        member,
        account: o.account || 'Manual',
        kind,
        symbol: o.fd_reference || o.isin || o.ticker || o.name,
        name: o.name || o.ticker || o.isin,
        date: o.trade_date,
        type: o.event_type.toUpperCase(),
        quantity: o.quantity,
        price: o.price,
        amount: o.amount,
        fees: o.fees,
      });
      const fp = fingerprint(draft),
        count = (counts.get(fp) || 0) + 1;
      counts.set(fp, count);
      return {
        row: i + 2,
        status: (count <= (known.get(fp) || 0) ? 'duplicate' : 'new') as 'new' | 'duplicate',
        draft,
        error: '',
      };
    } catch (e) {
      return { row: i + 2, status: 'invalid' as const, draft: null, error: (e as Error).message };
    }
  });
}
export function csvString(rows: (string | number | null)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? '');
          // Spreadsheet apps may ignore leading whitespace or interpret fullwidth operators.
          if (
            typeof v === 'string' &&
            (/[\t\r\n]/.test(s[0] || '') || /^[\s\u200B-\u200D\u2060]*[=+\-@＝＋－＠]/u.test(s))
          )
            s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}
