'use client';
import { type Entry } from '../../lib/domain/model';
import { fmtMoney } from '../../lib/utils/formatting';
import { Empty, Status } from './primitives';
export function EventTable({
  entries,
  privacy,
  name,
  reverse,
}: {
  entries: Entry[];
  privacy: boolean;
  name: (id: string) => string;
  reverse?: (id: string) => void;
}) {
  return (
    <div
      className={
        'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
      }
    >
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Holding</th>
            <th>Event</th>
            <th>Owner</th>
            <th
              className={
                'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
              }
            >
              Amount
            </th>
            {reverse && <th />}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id}>
              <td>{e.date}</td>
              <td>
                <b>{e.name}</b>
                <small>{e.account}</small>
              </td>
              <td>
                <Status
                  text={e.type.replaceAll('_', ' ')}
                  tone={
                    ['BUY', 'CONTRIBUTION', 'DIVIDEND', 'INTEREST'].includes(e.type)
                      ? 'good'
                      : 'neutral'
                  }
                />
              </td>
              <td>{name(e.member)}</td>
              <td
                className={
                  'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                }
              >
                {fmtMoney(e.amount, privacy)}
              </td>
              {reverse && (
                <td>
                  <button
                    className={
                      'text-button inline-flex items-center justify-center font-semibold whitespace-nowrap min-h-9 text-xs py-1.5 px-2 gap-1 [&:hover:not(:disabled)]:bg-(--soft-blue) rounded-panel text-(--brand)'
                    }
                    onClick={() => reverse(e.id)}
                  >
                    Reverse
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!entries.length && <Empty text="No transactions in this view." />}
    </div>
  );
}
