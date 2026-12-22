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
