'use client';
import { useState } from 'react';
import { Empty, Field, Panel, fmtMoney } from '../../components/ui/index';
import {
  emptyFinance,
  lookThrough,
  parseDisclosureCsv,
  validateDisclosure,
  type Disclosure,
} from '../../lib/domain/finance';
import { quoteKey, today } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { button, primary, grid, Rows, useFinanceAction } from './shared';
export function LookThrough() {
  const { state, holdings, asOf, privacy, readOnly, busy } = useWorkspace();
  const { run, error } = useFinanceAction();
  const [inputError, setInputError] = useState(''),
    [preview, setPreview] = useState<Disclosure | null>(null),
    [show, setShow] = useState(false);
  const data = lookThrough(
    holdings,
    state.finance?.disclosures ?? emptyFinance().disclosures,
    asOf ?? today(),
  );
  const funds = [
    ...new Map(
      holdings
        .filter((h) => ['mutual_fund', 'etf'].includes(h.kind))
        .map((h) => [quoteKey(h.kind, h.symbol), h]),
    ).values(),
  ];
  return (
    <>
      <Panel
        title="Company look-through"
        description="Direct shares plus company exposure inside your funds. Matches use ISINs; cash, debt, undisclosed weights and unpriced holdings are excluded."
        action={
          <button
            className={button}
            disabled={readOnly || busy || !funds.length}
            onClick={() => {
              setShow(!show);
              setPreview(null);
            }}
          >
            {show ? 'Close disclosure form' : 'Add fund disclosure'}
          </button>
        }
      >
        <p className="text-sm text-(--sub) mb-4">
          Mapped exposure {fmtMoney(data.covered, privacy)} of {fmtMoney(data.eligible, privacy)} in
          priced stocks and funds. {privacy ? '•••' : data.missing.length} holdings need disclosures
          or company ISINs.
        </p>
        <Rows headers={['Company / ISIN', 'Exposure', '% of priced stocks & funds']}>
          {data.companies.map((c) => (
            <tr key={c.isin}>
              <td>
                {privacy ? 'Company' : c.name}
                <small>{privacy ? '•••' : c.isin}</small>
              </td>
              <td>{fmtMoney(c.value, privacy)}</td>
              <td>
                {privacy
                  ? '•••'
                  : data.eligible
                    ? `${((c.value / data.eligible) * 100).toFixed(2)}%`
                    : '—'}
              </td>
            </tr>
          ))}
        </Rows>
        {!data.companies.length && (
          <Empty text="Add fund disclosures or record direct shares with company ISINs to see exposure." />
        )}
        {show && (
          <form
            className="mt-5 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              setInputError('');
              try {
                const form = new FormData(e.currentTarget);
                const fund = funds.find((h) => quoteKey(h.kind, h.symbol) === form.get('fund'))!;
                setPreview(
                  validateDisclosure({
                    symbol: fund.symbol,
                    kind: fund.kind,
                    date: form.get('date'),
                    source: form.get('source'),
                    companies: parseDisclosureCsv(String(form.get('csv'))),
                  }),
                );
              } catch (e) {
                setPreview(null);
                setInputError((e as Error).message);
              }
            }}
            onChange={() => setPreview(null)}
          >
            <div className={grid}>
              <Field label="Held fund">
                <select name="fund" required>
                  {funds.map((h) => (
                    <option key={quoteKey(h.kind, h.symbol)} value={quoteKey(h.kind, h.symbol)}>
                      {h.name} · {h.symbol}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Disclosure date">
                <input required name="date" type="date" max={today()} defaultValue={today()} />
              </Field>
            </div>
            <Field label="Source / disclosure reference">
              <input
                required
                name="source"
                maxLength={500}
                placeholder="AMC monthly portfolio · source URL or document name"
              />
            </Field>
            <Field label="Company holdings CSV · weights in percent">
              <textarea
                required
                name="csv"
                rows={7}
                maxLength={500000}
                className="w-full border border-(--border) rounded-xl p-3 font-mono text-sm"
                placeholder={'isin,name,weight\nINE040A01034,HDFC Bank,8.5'}
              />
            </Field>
            <p className="text-xs text-(--sub)">
              Paste the equity-company rows from an actual disclosure. Weights are not renormalized.
              Saving replaces a disclosure for the same fund and date.
            </p>
            {inputError && (
              <p role="alert" className="text-(--negative)">
                {inputError}
              </p>
            )}
            {error}
            <button className={button} disabled={busy || readOnly}>
              Preview disclosure
            </button>
            {preview && (
              <div className="p-4 border border-(--border) rounded-xl flex flex-col gap-3">
                <p>
                  {preview.companies.length} companies ·{' '}
                  {preview.companies.reduce((n, c) => n + c.weight, 0).toFixed(2)}% disclosed ·{' '}
                  {preview.date}
                </p>
                <Rows headers={['Company', 'ISIN', 'Weight']}>
                  {preview.companies.map((c) => (
                    <tr key={c.isin}>
                      <td>{c.name}</td>
                      <td>{c.isin}</td>
                      <td>{c.weight}%</td>
                    </tr>
                  ))}
                </Rows>
                <button
                  type="button"
                  className={primary}
                  disabled={busy || readOnly}
                  onClick={() =>
                    void run(
                      { action: 'disclosure', disclosure: preview },
                      'Fund disclosure saved',
                      () => {
                        setPreview(null);
                        setShow(false);
                      },
                    )
                  }
                >
                  Save disclosure
                </button>
              </div>
            )}
          </form>
        )}
      </Panel>
      <Panel
        title="Fund overlap"
        description="Sum of the smaller company weight in each pair of disclosures. Partial disclosures give a lower bound; this does not measure correlation."
      >
        <Rows headers={['Fund A', 'Fund B', 'Disclosed overlap']}>
          {data.pairs.map((p, i) => (
            <tr key={i}>
              <td>{privacy ? 'Fund' : p.a}</td>
              <td>{privacy ? 'Fund' : p.b}</td>
              <td>{privacy ? '•••' : `${p.percent.toFixed(2)}%`}</td>
            </tr>
          ))}
        </Rows>
        {!data.pairs.length && (
          <Empty text="Add disclosures for at least two held funds to compare their overlap." />
        )}
        {data.funds.map((f) => (
          <p
            className="text-xs text-(--sub) mt-3"
            key={quoteKey(f.disclosure.kind, f.disclosure.symbol)}
          >
            {privacy ? 'Fund' : f.name} · {f.disclosure.date} ·{' '}
            {privacy ? 'Source hidden' : f.disclosure.source}
          </p>
        ))}
      </Panel>
    </>
  );
}
