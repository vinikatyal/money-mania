import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocationDrift, validateTarget, zeroWeights } from '../lib/domain/allocation-targets.ts';
import {
  applyAction,
  emptyLedger,
  ledgerSnapshot,
  validateLedger,
} from '../lib/domain/browser-ledger.ts';
import type { Holding } from '../lib/domain/model.ts';
const target = { member: 'all', weights: { ...zeroWeights(), equity: 60, fd: 40 } };
const h = (kind: Holding['kind'], value: number | null): Holding => ({
  key: kind,
  kind,
  value,
  member: 'a',
  account: 'test',
  symbol: kind,
  name: kind,
  units: 1,
  price: value,
  priceDate: null,
  cost: 100,
  gain: 0,
  lots: [],
});
test('allocation targets require explicit, finite weights totalling 100%', () => {
  assert.deepEqual(validateTarget(target), target);
  assert.throws(() => validateTarget({ member: 'all', weights: zeroWeights() }), /total 100/);
  assert.throws(
    () => validateTarget({ ...target, weights: { ...target.weights, equity: NaN } }),
    /between/,
  );
  assert.throws(
    () => validateTarget({ ...target, weights: { ...target.weights, unknown: 1 } }),
    /valid/,
  );
});
test('drift reports percentage-point gaps and cash-only amounts conserve contribution', () => {
  const r = allocationDrift([h('equity', 800), h('fd', 200)], target, 100);
  assert.equal(r.rows.find((r) => r.kind === 'equity')?.drift, 20);
  assert.equal(r.rows.find((r) => r.kind === 'equity')?.adjustment, -140);
  assert.equal(r.rows.find((r) => r.kind === 'fd')?.adjustment, 240);
  assert.equal(r.rows.find((r) => r.kind === 'fd')?.contribution, 100);
  assert.equal(
    r.rows.reduce((n, r) => n + r.contribution, 0),
    100,
  );
  assert.equal(allocationDrift([h('equity', null)], target).actionable, false);
  const empty = allocationDrift([], target, 123.45);
  assert.equal(
    empty.rows.reduce((n, r) => n + Math.round(r.contribution * 100), 0),
    12345,
  );
});
test('household and per-member targets persist separately in compatible backups', () => {
  const l = emptyLedger();
  applyAction(l, { action: 'member', name: 'Owner', pan: 'ABCDE1234F' });
  const member = l.tables.members[0].id;
  applyAction(l, { action: 'allocationTarget', target });
  applyAction(l, { action: 'allocationTarget', target: { ...target, member } });
  assert.equal(ledgerSnapshot(validateLedger(l)).finance?.targets?.length, 2);
  applyAction(l, { action: 'clearAllocationTarget', member });
  assert.equal(ledgerSnapshot(l).finance?.targets?.length, 1);
  assert.throws(
    () => applyAction(l, { action: 'allocationTarget', target: { ...target, member: 'missing' } }),
    /Unknown family/,
  );
  applyAction(l, { action: 'autoPrices', enabled: true });
  assert.equal(ledgerSnapshot(validateLedger(l)).finance?.autoPrices, true);
  const old = emptyLedger();
  assert.equal(ledgerSnapshot(validateLedger(old)).finance?.autoPrices, undefined);
});
