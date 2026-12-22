import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('root layout includes the MoneyMania global stylesheet', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(layout, /import\s+['"]\.\/globals\.css['"]/);
  assert.match(css, /\.workspace\s*\{/);
  assert.match(css, /\.dashboard-hero-grid\s*\{/);
});

test('initial dashboard render defers current date and browser preferences until hydration', () => {
  const page = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /\[asOf, setAsOf\] = useState<string \| null>\(null\)/);
  assert.match(page, /setAsOf\(today\(\)\)/);
  assert.doesNotMatch(page, /new Date\(today\(\)/);
});

test('browser dashboard has no portfolio upload or cloud API routes', () => {
  const page = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../lib/browser-store.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /fetch\(|\/api\//);
  assert.doesNotMatch(store, /fetch\(|\/api\//);
  assert.match(store, /indexedDB\.open/);
  assert.match(store, /encryptLedger/);
});

import { navigation, pages } from '../app/navigation.ts';

test('all sidebar destinations have unique stable routes and rendered pages', () => {
  const source = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
  const routes = navigation.flatMap((group) => group.items);
  assert.deepEqual(routes, [
    'overview',
    'holdings',
    'allocation',
    'transactions',
    'imports',
    'reconcile',
    'tax',
    'health',
    'settings',
  ]);
  assert.equal(new Set(routes).size, Object.keys(pages).length);
  for (const route of routes) {
    assert(pages[route].label);
    assert(pages[route].description);
    assert(source.includes(`page === '${route}'`));
  }
  assert(source.includes('Search transactions'));
  assert(source.includes('onClick={() => go(id)}'));
  assert(source.includes('aria-current={page === id'));
  assert(!source.includes("['Positions', 'Open lots', 'Ledger events']"));
  assert(source.includes('onAdd={readOnly ? undefined : addBalance}'));
});

test('vault credentials cannot be submitted by a native form or stored by the app', () => {
  const source = readFileSync(
    new URL('../app/components/vault-access.tsx', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(source, /<form\b|type="submit"|new FormData|name="password"|name="confirm"/);
  assert.doesNotMatch(
    source,
    /autoComplete="(?:current-password|new-password)"|localStorage|sessionStorage|indexedDB|fetch\(/,
  );
  assert.equal((source.match(/autoComplete="off"/g) || []).length, 2);
  assert.match(source, /clearPasswords\(\);\s+try\s*\{\s+await onAccess/);
});
