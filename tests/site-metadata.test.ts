import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSiteConfig } from '../lib/seo/site-metadata.ts';

test('search URLs use a configured public origin and exclude development and previews', () => {
  assert.equal(getSiteConfig({ NODE_ENV: 'production' }).indexable, false);
  const production = getSiteConfig({ SITE_URL: 'https://moniq.example', NODE_ENV: 'production' });
  assert.equal(production.url?.href, 'https://moniq.example/');
  assert.equal(production.indexable, true);
  for (const env of [
    { SITE_URL: 'http://localhost:3000', NODE_ENV: 'production' },
    { SITE_URL: 'https://moniq.example', NODE_ENV: 'development' },
    { SITE_URL: 'https://moniq.example', NODE_ENV: 'production', VERCEL_ENV: 'preview' },
  ])
    assert.equal(getSiteConfig(env).indexable, false);
  for (const SITE_URL of [
    'ftp://moniq.example',
    'https://user:password@moniq.example',
    'https://moniq.example/app',
    'https://moniq.example/?token=secret',
  ])
    assert.throws(() => getSiteConfig({ SITE_URL }));
});
