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
      <div
        className={
          'inline-form standalone flex items-end gap-3.5 flex-wrap pt-4 pb-5.5 px-5 [&_.field]:min-w-52.5 [&.standalone]:p-0 [&.standalone_.field]:min-w-42.5 max-mobile:p-3.5 max-mobile:[&_.field]:min-w-32.5 max-mobile:[&_.field]:flex-1'
        }
      >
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
          className={
            'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
          }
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
      <div
        className={
          'metrics three grid grid-cols-[repeat(4,_minmax(0,_1fr))] gap-4 [&.three]:grid-cols-[repeat(3,_minmax(0,_1fr))] max-tablet:[&.three]:grid-cols-[repeat(2,_minmax(0,_1fr))] max-mobile:grid-cols-[repeat(2,_minmax(0,_1fr))] max-mobile:gap-2.5 max-mobile:[&.three]:grid-cols-[1fr]'
        }
      >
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
        <div
          className={
            'table-scroll overflow-auto max-w-full [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent] rounded-xl border border-solid border-(--border-light) [&_th]:bg-(--surface2) [&_th]:border-t-0 [&_th]:[border-top-style:none] [&_th]:[border-top-color:currentColor] [&_th]:text-(--sub) [&_th]:text-xs'
          }
        >
          <table>
            <thead>
              <tr>
                <th>Asset</th>
                <th>Acquired</th>
                <th>Sold</th>
                <th>Days held</th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Proceeds
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Cost basis
                </th>
                <th
                  className={
                    'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                  }
                >
                  Gain
                </th>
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
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    {fmtMoney(g.proceeds, privacy)}
                  </td>
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums'
                    }
                  >
                    {fmtMoney(g.cost, privacy)}
                  </td>
                  <td
                    className={
                      'num [&:is(td)]:text-right [&:is(td)]:tabular-nums [&:is(th)]:text-right [&:is(th)]:tabular-nums ' +
                      (g.gain >= 0 ? 'positive text-(--positive)!' : 'negative text-(--negative)!')
                    }
                  >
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
      <div
        className={
          'notice border border-solid border-(--border) bg-(--surface) py-3.75 px-4.25 text-(--sub) flex items-start gap-2.75 text-sm [&_svg]:text-(--brand) max-mobile:text-xs rounded-card-lg'
        }
      >
        <Info size={17} /> Ledger report only, not a tax calculation or filing-ready Schedule 112A.
        Tax rates, exemptions, grandfathering and corporate-action adjustments are not yet ported.
      </div>
    </>
  );
}
