'use client';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { Empty, Field, Metric, Panel, fmtMoney, fmtQty } from '../../components/ui/index';
import { keyOf, today } from '../../lib/domain/model';
import { npsClasses, npsSchemes, npsValue, type NpsScheme } from '../../lib/domain/nps';
import { useWorkspace } from '../workspace/workspace-context';
import { button, primary, grid, Rows, useFinanceAction } from './shared';

export function NpsView() {
  const { member, bucket } = useWorkspace();
  return <NpsContent key={`${member}|${bucket}`} />;
}
function NpsContent() {
  const { state, holdings, member, bucket, readOnly, busy, privacy, name, setForm, asOf } =
    useWorkspace();
  const { run, error } = useFinanceAction();
  const [editing, setEditing] = useState<NpsScheme | 'new' | null>(null);
  const [recording, setRecording] = useState<NpsScheme | null>(null);
  const [mode, setMode] = useState('CONTRIBUTION');
  const schemes = npsSchemes(state).filter(
    (s) => (member === 'all' || s.member === member) && (bucket === 'all' || bucket === 'nps'),
  );
  const nps = holdings.filter((h) => h.kind === 'nps');
  const summary = npsValue(nps);
  function openRecord(s: NpsScheme) {
    setMode('CONTRIBUTION');
    setRecording(s);
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    await run({ action: 'npsScheme', scheme: { ...data, kind: 'nps' } }, 'NPS scheme saved', () =>
      setEditing(null),
    );
  }
  async function record(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    await run(
      {
        action: 'npsRecord',
        scheme: recording,
        record: {
          mode,
          date: data.date,
          units: Number(data.units),
          nav: Number(data.nav),
          amount: Number(data.amount),
          fees: Number(data.fees),
        },
      },
      'NPS record saved',
      () => setRecording(null),
    );
  }
  const current = editing && editing !== 'new' ? editing : undefined;
  const blocked = readOnly || busy;
  return (
    <div className="flex flex-col gap-6">
      <div className={grid}>
        <Metric
          label={summary.missing ? 'NPS value · partial' : 'NPS value'}
          value={fmtMoney(summary.value, privacy)}
          note={`${summary.missing} holdings missing NAVs · as of ${asOf}`}
        />
        <Metric
          label="Acquisition history"
          value={privacy ? '•••' : `${nps.filter((h) => h.cost === null).length} incomplete`}
          note="Statement units alone do not establish contributions or returns"
        />
      </div>
      <div className="grid grid-cols-3 gap-4 max-mobile:grid-cols-1">
        {(['I', 'II', 'unspecified'] as const).map((tier) => {
          const keys = new Set(schemes.filter((s) => s.tier === tier).map(keyOf));
          const sum = npsValue(nps.filter((h) => keys.has(h.key)));
          return (
            <Metric
              key={tier}
              label={tier === 'unspecified' ? 'Tier not set' : `Tier ${tier}`}
              value={fmtMoney(sum.value, privacy)}
              note={
                sum.missing
                  ? `${sum.missing} missing NAVs · partial value`
                  : 'Recorded units × latest dated NAV'
              }
            />
          );
        })}
      </div>
      <Panel
        title="NPS schemes"
        description="Track each pension fund manager, tier and scheme separately. Use an account alias; a full PRAN is not needed."
        action={
          <button
            className={primary}
            disabled={blocked || (bucket !== 'all' && bucket !== 'nps')}
            onClick={() => (state.members.length ? setEditing('new') : setForm('member'))}
          >
            Add NPS scheme
          </button>
        }
      >
        <Rows
          headers={[
            'Scheme / owner',
            'Tier / fund manager',
            'Asset class',
            'Units / NAV',
            'Value / cost',
            'Actions',
          ]}
        >
          {schemes.map((s) => {
            const h = nps.find((h) => h.key === keyOf(s));
            return (
              <tr key={keyOf(s)}>
                <td>
                  <b>{privacy ? 'NPS scheme' : s.name}</b>
                  <small>
                    {privacy ? '•••' : `${s.symbol} · ${name(s.member)} · ${s.account}`}
                  </small>
                </td>
                <td>
                  {s.tier === 'unspecified' ? 'Tier not set' : `Tier ${s.tier}`}
                  <small>{privacy ? '•••' : s.fundManager || 'Fund manager not set'}</small>
                </td>
                <td>{npsClasses[s.assetClass]}</td>
                <td>
                  {privacy ? '•••' : h ? fmtQty(h.units, privacy) : '—'}
                  <small>
                    {h
                      ? `${h.price === null ? 'NAV missing' : `₹ ${fmtQty(h.price, privacy)}`} · ${h.priceDate ?? 'NAV missing'}`
                      : 'No current holding'}
                  </small>
                </td>
                <td>
                  {h ? fmtMoney(h.value, privacy) : '—'}
                  <small>
                    {h
                      ? h.cost === null
                        ? 'Cost unknown'
                        : `Cost ${fmtMoney(h.cost, privacy)}`
                      : 'Add a contribution or closing balance'}
                  </small>
                </td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button className={button} disabled={blocked} onClick={() => setEditing(s)}>
                      Edit details
                    </button>
                    <button className={button} disabled={blocked} onClick={() => openRecord(s)}>
                      Add record
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </Rows>
        {!schemes.length && (
          <Empty text="No NPS schemes in this selection. Add a scheme, then record contributions or your statement’s closing units and NAV." />
        )}
        <p className="text-xs text-(--sub) mt-4">
          NAVs are entered manually from your NPS statement or pension fund source. Automatic
          market-price refresh does not cover NPS. Existing NPS transactions and balances appear
          here; set their tier and scheme details once.
        </p>
      </Panel>
      <Panel
        title="NPS asset mix"
        description="Based on scheme classifications and recorded values. Composite schemes stay separate; their underlying allocation is not inferred."
      >
        <Rows headers={['Asset class', 'Recorded value']}>
          {Object.entries(npsClasses).map(([assetClass, label]) => {
            const keys = new Set(schemes.filter((s) => s.assetClass === assetClass).map(keyOf));
            const sum = npsValue(nps.filter((h) => keys.has(h.key)));
            return (
              <tr key={assetClass}>
                <td>{label}</td>
                <td>
                  {fmtMoney(sum.value, privacy)}
                  {sum.missing > 0 && <small>{sum.missing} missing NAVs · partial</small>}
                </td>
              </tr>
            );
          })}
        </Rows>
        <p className="text-xs text-(--sub) mt-4">
          Contributions and withdrawals feed your portfolio’s money-weighted returns when history
          and valuations are complete. This tracker does not calculate NPS tax deductions,
          withdrawal eligibility or annuity benefits.
        </p>
        <div className="flex gap-3 mt-4">
          <Link className={button} href="/performance">
            View performance
          </Link>
          <Link className={button} href="/transactions">
            Review transactions
          </Link>
        </div>
      </Panel>
      {editing && (
        <DialogFrame
          title={current ? 'Edit NPS scheme' : 'Add NPS scheme'}
          description="Saved in your encrypted local vault"
          close={() => setEditing(null)}
        >
          <form onSubmit={save} className="p-6 flex flex-col gap-4">
            <Field label="Owner">
              <select
                name="member"
                defaultValue={current?.member ?? (member === 'all' ? state.members[0]?.id : member)}
              >
                {state.members
                  .filter((m) => !current || m.id === current.member)
                  .map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Account alias">
              <input
                name="account"
                required
                maxLength={200}
                readOnly={!!current}
                defaultValue={current?.account}
                placeholder="My NPS account"
              />
            </Field>
            <Field label="Scheme identifier">
              <input
                name="symbol"
                required
                maxLength={80}
                readOnly={!!current}
                defaultValue={current?.symbol}
                placeholder="Exact scheme code, or a unique manager-tier-scheme alias"
              />
            </Field>
            <p className="text-xs text-(--sub)">
              Use a different identifier for each fund manager, tier and scheme variant. The same
              identifier shares NAVs across owners and accounts.
            </p>
            <Field label="Scheme name">
              <input name="name" required maxLength={200} defaultValue={current?.name} />
            </Field>
            <div className={grid}>
              <Field label="Tier">
                <select name="tier" defaultValue={current?.tier ?? 'I'}>
                  <option value="I">Tier I</option>
                  <option value="II">Tier II</option>
                  <option value="unspecified">Not set</option>
                </select>
              </Field>
              <Field label="Asset class">
                <select name="assetClass" defaultValue={current?.assetClass ?? 'OTHER'}>
                  {Object.entries(npsClasses).map(([key, label]) => (
                    <option key={key} value={key}>
                      {key} · {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Pension fund manager">
              <input
                name="fundManager"
                maxLength={200}
                defaultValue={current?.fundManager}
                placeholder="As shown on your statement"
              />
            </Field>
            {error}
            <button className={primary} disabled={blocked}>
              Save scheme
            </button>
          </form>
        </DialogFrame>
      )}
      {recording && (
        <DialogFrame
          title="Add NPS record"
          description={privacy ? 'NPS scheme' : recording.name}
          close={() => setRecording(null)}
        >
          <form onSubmit={record} className="p-6 flex flex-col gap-4">
            <Field label="Record type">
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="CONTRIBUTION">Contribution / unit allotment</option>
                <option value="WITHDRAWAL">Withdrawal / unit redemption</option>
                <option value="balance">Statement closing balance</option>
                <option value="nav">NAV update only</option>
              </select>
            </Field>
            <Field label="Date">
              <input name="date" type="date" required defaultValue={today()} max={today()} />
            </Field>
            {mode !== 'nav' && (
              <Field label={mode === 'balance' ? 'Closing units' : 'Units allotted / redeemed'}>
                <input
                  name="units"
                  type="number"
                  step="any"
                  min={mode === 'balance' ? '0' : '0.00000001'}
                  max="1000000000000"
                  required
                />
              </Field>
            )}
            <Field label="NAV (₹ per unit)">
              <input
                name="nav"
                type="number"
                step="any"
                min="0.00000001"
                max="1000000000000"
                required
              />
            </Field>
            {['CONTRIBUTION', 'WITHDRAWAL'].includes(mode) && (
              <>
                <Field label="Amount invested / gross proceeds (₹)">
                  <input
                    name="amount"
                    type="number"
                    step="any"
                    min="0.01"
                    max="1000000000000"
                    required
                  />
                </Field>
                <Field label="Additional fees (₹)">
                  <input
                    name="fees"
                    type="number"
                    step="any"
                    min="0"
                    max="1000000000000"
                    defaultValue="0"
                    required
                  />
                </Field>
                <p className="text-xs text-(--sub)">
                  Amount should match units × allotment or redemption NAV, before fees.
                  Contributions include fees in cost; withdrawals deduct fees from proceeds. Enter
                  only fees not already reflected in units or NAV.
                </p>
              </>
            )}
            {mode === 'balance' && (
              <p className="text-xs text-(--sub)">
                Enter closing units and NAV for the same date. A statement balance updates holdings
                without creating contribution history or acquisition cost.
              </p>
            )}
            {mode === 'nav' && (
              <p className="text-xs text-(--sub)">
                Updates this scheme’s NAV across all accounts. A newer dated NAV remains the current
                valuation.
              </p>
            )}
            {error}
            <button className={primary} disabled={blocked}>
              Save record
            </button>
          </form>
        </DialogFrame>
      )}
    </div>
  );
}
