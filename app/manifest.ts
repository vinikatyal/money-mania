import type { MetadataRoute } from 'next';
import { siteDescription } from '../lib/seo/site-metadata';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Moniq — Know your money',
    short_name: 'Moniq',
    description: siteDescription,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#e6f7f0',
    theme_color: '#0d1b2a',
    lang: 'en',
    categories: ['finance', 'productivity'],
    icons: [
      { src: '/icons/moniq-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/moniq-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/moniq-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
