import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
export default function config(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    // No portfolio API, cloud database, or environment credentials.
    poweredByHeader: false,
    // No remote image optimizer is needed for this local-first application.
    images: { unoptimized: true },
    devIndicators: false,
    experimental: { cpus: 2 },
    async headers() {
      return [
        {
          source: '/:path*',
          headers: [
            { key: 'Referrer-Policy', value: 'no-referrer' },
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'X-Frame-Options', value: 'DENY' },
            {
              key: 'Permissions-Policy',
              value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
            },
          ],
        },
      ];
    },
  };
}
