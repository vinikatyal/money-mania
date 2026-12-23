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
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Holding</th>
            <th>Event</th>
            <th>Owner</th>
            <th className="num">Amount</th>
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
              <td className="num">{fmtMoney(e.amount, privacy)}</td>
              {reverse && (
                <td>
                  <button className="text-button" onClick={() => reverse(e.id)}>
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
