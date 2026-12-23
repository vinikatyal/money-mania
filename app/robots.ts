import type { MetadataRoute } from 'next';
import { getSiteConfig } from '../lib/seo/site-metadata';
export default function robots(): MetadataRoute.Robots {
  const { url, indexable } = getSiteConfig();
  return indexable && url
    ? {
        rules: { userAgent: '*', allow: '/', disallow: '/pdfjs/' },
        sitemap: new URL('/sitemap.xml', url).href,
      }
    : { rules: { userAgent: '*', disallow: '/' } };
}
