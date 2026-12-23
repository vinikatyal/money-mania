'use client';
import { download } from '../../components/ui/index';
import { type Snapshot } from '../../lib/domain/model';
import { csvString } from '../../lib/statements/csv';
export function exportLedger(state: Snapshot, entries = state.entries) {
  download(
    'moniq-ledger.csv',
    csvString([
      [
        'account',
        'pan',
        'kind',
        'isin',
        'ticker',
        'name',
        'event_type',
        'trade_date',
        'quantity',
        'price',
        'amount',
        'fees',
      ],
      ...entries.map((e) => [
        e.account,
        state.members.find((m) => m.id === e.member)?.pan || '',
        e.kind,
        '',
        e.symbol,
        e.name,
        e.type,
        e.date,
        e.quantity,
        e.price,
        e.amount,
        e.fees,
      ]),
    ]),
  );
}
