import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function config(phase: string): NextConfig {
  return {
    // Never let a development watcher overwrite chunks used by a production server.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next-prod',
    serverExternalPackages: ['pdfjs-dist', '@napi-rs/canvas', 'xlsx'],
    poweredByHeader: false,
    devIndicators: false,
    experimental: { cpus: 2 },
  };
}
