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
