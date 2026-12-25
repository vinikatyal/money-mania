import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Holding } from '../lib/domain/model.ts';
import { chatMetrics, chatTopic } from '../features/chat/chat-replies.ts';

const holding = (values: Partial<Holding>): Holding => ({
  key: 'test',
  symbol: 'TEST',
  name: 'Test',
  member: 'member',
  account: 'account',
  kind: 'equity',
  units: 1,
  cost: null,
  price: null,
  priceDate: null,
  value: null,
  gain: null,
  lots: [],
  ...values,
});

test('chat preserves unknown values and distinguishes genuine zero gains', () => {
  assert.equal(chatMetrics([]).value, null);
  assert.equal(chatMetrics([holding({})]).gain, null);
  const result = chatMetrics([
    holding({ value: 100, cost: 100, gain: 0 }),
    holding({ value: 50 }),
    holding({}),
  ]);
  assert.deepEqual(result, {
    value: 150,
    gain: 0,
    missingPrices: 1,
    missingCosts: 2,
    gainCoverage: 1,
  });
});

test('chat routes supported prompts and leaves unsupported requests explicit', () => {
  assert.equal(chatTopic('Track my NPS statement'), 'nps');
  assert.equal(chatTopic('National Pension System balance'), 'nps');
  assert.equal(chatTopic('Show my holdings'), 'overview');
  assert.equal(chatTopic('Explain unrealized P&L'), 'pnl');
  assert.equal(chatTopic('How are my investments allocated?'), 'allocation');
  assert.equal(chatTopic('Upload my CAS'), 'import');
  assert.equal(chatTopic('Check for missing prices'), 'health');
  assert.equal(chatTopic('Buy a stock for me'), 'help');
});
