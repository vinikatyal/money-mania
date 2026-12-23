import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  contentSecurityPolicy,
  createCspNonce,
  VAULT_IDLE_TIMEOUT_MS,
} from '../lib/security/security-policy.ts';
import { csvString, readCsv } from '../lib/statements/csv.ts';

test('production CSP authorizes only nonce-bearing scripts and blocks native forms', () => {
  const nonce = createCspNonce();
  assert.equal(atob(nonce).length, 16);
  assert.notEqual(nonce, createCspNonce());
  const policy = contentSecurityPolicy(nonce);
  assert.match(
    policy,
    new RegExp("script-src 'self' 'nonce-" + nonce.replace(/[+]/g, '\\+') + "' 'strict-dynamic';"),
  );
  assert.doesNotMatch(policy, /script-src[^;]*unsafe-(inline|eval)/);
  assert.match(policy, /script-src-attr 'none'/);
  assert.match(policy, /connect-src 'self';/);
  assert.match(policy, /form-action 'none'/);
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.match(contentSecurityPolicy(nonce, true), /script-src[^;]*'unsafe-eval'/);
});

test('CSV exports neutralize spreadsheet formula prefixes but preserve numeric cells', () => {
  const hostile = [
    '=2+2',
    '+1',
    '-2',
    '@SUM(1)',
    '  =1',
    '\ttext',
    '\rtext',
    '\ntext',
    '\u200B＝1',
    '＋1',
    '＠X',
    '－1',
    '=1,"2"',
  ];
  const values = readCsv(csvString([[...hostile, -2, 'ordinary, "quoted" text']]))[0];
  assert.deepEqual(
    values.slice(0, hostile.length),
    hostile.map((value) => "'" + value),
  );
  assert.equal(values[hostile.length], '-2');
  assert.equal(values[hostile.length + 1], 'ordinary, "quoted" text');
  assert.equal(VAULT_IDLE_TIMEOUT_MS, 900000);
});
