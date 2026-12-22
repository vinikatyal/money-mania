import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function config(phase: string): NextConfig {
  return {
    // Never let a development watcher overwrite chunks used by a production server.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    // Hosted deployments are a read-only demonstration until durable storage and authentication exist.
    env: {
      NEXT_PUBLIC_MONEYMANIA_CLOUD:
        process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
          ? '1'
          : '0',
      NEXT_PUBLIC_MONEYMANIA_HOSTED_DEMO:
        process.env.VERCEL === '1' || process.env.NEXT_PUBLIC_MONEYMANIA_HOSTED_DEMO === '1'
          ? '1'
          : '0',
    },
    serverExternalPackages: ['pdfjs-dist', '@napi-rs/canvas', 'xlsx'],
    poweredByHeader: false,
    devIndicators: false,
    experimental: { cpus: 2 },
  };
}
