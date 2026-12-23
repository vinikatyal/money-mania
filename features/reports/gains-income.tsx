'use client';
import { Download, Info } from 'lucide-react';
import { useState } from 'react';
import {
  Empty,
  EventTable,
  Field,
  Metric,
  Panel,
  download,
  fmtMoney,
  sum,
} from '../../components/ui/index';
import { replay } from '../../lib/domain/ledger';
import { kindLabel, today } from '../../lib/domain/model';
import { csvString } from '../../lib/statements/csv';
export function Tax({
  result,
  privacy,
  name,
}: {
  result: ReturnType<typeof replay>;
  privacy: boolean;
  name: (id: string) => string;
}) {
  const now = today(),
    year = Number(now.slice(0, 4)) - (Number(now.slice(5, 7)) < 4 ? 1 : 0),
    [fy, setFY] = useState(year),
    gains = result.gains.filter((g) => g.date >= `${fy}-04-01` && g.date < `${fy + 1}-04-01`),
    income = result.income.filter((e) => e.date >= `${fy}-04-01` && e.date < `${fy + 1}-04-01`),
    taxTotal = sum(gains.map((g) => g.gain));
  return (
    <>
      <div className="inline-form standalone">
        <Field label="Financial year">
          <select value={fy} onChange={(e) => setFY(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => year - i).map((y) => (
              <option key={y} value={y}>
                FY {y}–{String(y + 1).slice(2)}
              </option>
            ))}
          </select>
        </Field>
        <button
          className="secondary"
          onClick={() =>
            download(
              `realized-gains-fy-${fy}.csv`,
              csvString([
                [
                  'Asset',
                  'Member',
                  'Acquired',
                  'Sold',
                  'Units',
                  'Proceeds',
                  'Cost',
                  'Gain',
                  'Days held',
                ],
                ...gains.map((g) => [
                  g.name,
                  name(g.member),
                  g.acquired,
                  g.date,
                  g.units,
                  g.proceeds,
                  g.cost,
                  g.gain,
                  g.days,
                ]),
              ]),
            )
          }
        >
          <Download size={16} /> Export gains
        </button>
      </div>
      <div className="metrics three">
        <Metric
          label="Matched sale proceeds"
          value={fmtMoney(sum(gains.map((g) => g.proceeds)), privacy)}
        />
        <Metric
          label="Realized gain / loss"
          value={fmtMoney(taxTotal, privacy)}
          tone={taxTotal >= 0 ? 'positive' : 'negative'}
        />
        <Metric
          label="Dividends & interest"
          value={fmtMoney(sum(income.map((e) => e.amount)), privacy)}
        />
      </div>
      <Panel
        title="Realized FIFO lots"
        description="Matched acquisition and disposal records during the selected financial year."
      >
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>Acquired</th>
                <th>Sold</th>
                <th>Days held</th>
                <th className="num">Proceeds</th>
                <th className="num">Cost basis</th>
                <th className="num">Gain</th>
              </tr>
            </thead>
            <tbody>
              {gains.map((g, i) => (
                <tr key={i}>
                  <td>
                    <b>{g.name}</b>
                    <small>
                      {name(g.member)} · {kindLabel[g.kind]}
                    </small>
                  </td>
                  <td>{g.acquired}</td>
                  <td>{g.date}</td>
                  <td>{g.days}</td>
                  <td className="num">{fmtMoney(g.proceeds, privacy)}</td>
                  <td className="num">{fmtMoney(g.cost, privacy)}</td>
                  <td className={'num ' + (g.gain >= 0 ? 'positive' : 'negative')}>
                    {fmtMoney(g.gain, privacy)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!gains.length && <Empty text="No matched disposals in this financial year." />}
        </div>
      </Panel>
      <Panel
        title="Recorded income"
        description="Dividends and interest credited in the selected financial year."
      >
        <EventTable entries={income} privacy={privacy} name={name} />
      </Panel>
      <div className="notice">
        <Info size={17} /> Ledger report only, not a tax calculation or filing-ready Schedule 112A.
        Tax rates, exemptions, grandfathering and corporate-action adjustments are not yet ported.
      </div>
    </>
  );
}
