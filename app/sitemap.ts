import type { MetadataRoute } from 'next';
import { getSiteConfig } from '../lib/seo/site-metadata';
export default function sitemap(): MetadataRoute.Sitemap {
  const { url, indexable } = getSiteConfig();
  return indexable && url ? [{ url: url.href }] : [];
}
