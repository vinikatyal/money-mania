import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('root layout loads Tailwind and shared design tokens', () => {
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../app/styles/globals.css', import.meta.url), 'utf8');
  assert.match(layout, /import\s+['"]\.\/styles\/globals\.css['"]/);
  assert.match(css, /@import ['"]tailwindcss\/utilities\.css['"]/);
  assert.match(css, /@theme\s*\{/);
  assert.match(css, /--spacing:\s*4px/);
  assert.doesNotMatch(layout, /moniq-theme\.css/);
});

test('initial dashboard render defers current date and browser preferences until hydration', () => {
  const page = readFileSync(
    new URL('../features/workspace/use-workspace.ts', import.meta.url),
    'utf8',
  );
  assert.match(page, /\[asOf, setAsOf\] = useState<string \| null>\(null\)/);
  assert.match(page, /setAsOf\(today\(\)\)/);
  assert.doesNotMatch(page, /new Date\(today\(\)/);
});

test('browser dashboard has no portfolio upload or cloud API routes', () => {
  const page = readFileSync(
    new URL('../features/workspace/use-workspace.ts', import.meta.url),
    'utf8',
  );
  const store = readFileSync(new URL('../lib/storage/browser-store.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /fetch\(|\/api\//);
  assert.doesNotMatch(store, /fetch\(|\/api\//);
  assert.match(store, /indexedDB\.open/);
  assert.match(store, /encryptLedger/);
});

import { navigation, pages, pageHref, pageForPath } from '../features/workspace/navigation.ts';

test('all sidebar destinations resolve to concrete route pages', () => {
  const routes = navigation.flatMap((group) => group.items);
  assert.equal(new Set(routes).size, Object.keys(pages).length);
  const hrefs = routes.map(pageHref);
  assert.equal(new Set(hrefs).size, routes.length);
  for (const route of routes) {
    assert(pages[route].label);
    assert(pages[route].description);
    assert.equal(pageForPath(pageHref(route)), route);
    const path =
      route === 'overview' ? '../app/(workspace)/page.tsx' : `../app/(workspace)/${route}/page.tsx`;
    const source = readFileSync(new URL(path, import.meta.url), 'utf8');
    assert.match(source, /export default function Page/);
  }
  const sidebar = readFileSync(
    new URL('../components/layout/workspace-sidebar.tsx', import.meta.url),
    'utf8',
  );
  assert.match(sidebar, /href=\{pageHref\(id\)\}/);
  const layout = readFileSync(new URL('../app/(workspace)/layout.tsx', import.meta.url), 'utf8');
  assert.match(layout, /<WorkspaceProvider>/);
  assert.match(layout, /<WorkspaceShell>/);
});

test('vault credentials cannot be submitted by a native form or stored by the app', () => {
  const source = readFileSync(
    new URL('../features/vault/vault-access.tsx', import.meta.url),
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
