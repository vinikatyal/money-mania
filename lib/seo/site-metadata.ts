export const siteName = 'Moniq';
export const siteTitle = 'Moniq — Private Portfolio Tracker | Know your money';
export const siteDescription =
  'Track your household investments with Moniq. Import CAS and broker statements, review holdings and P&L, and keep your portfolio encrypted on your device.';

export function getSiteConfig(env: Record<string, string | undefined> = process.env) {
  let url: URL | undefined;
  if (env.SITE_URL?.trim()) {
    const candidate = new URL(env.SITE_URL.trim());
    if (
      !['https:', 'http:'].includes(candidate.protocol) ||
      candidate.username ||
      candidate.password ||
      candidate.pathname !== '/' ||
      candidate.search ||
      candidate.hash
    )
      throw Error('SITE_URL must be an HTTP(S) origin, for example https://your-domain.com.');
    url = candidate;
  }
  const local = !url || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const indexable = !local && env.NODE_ENV === 'production' && env.VERCEL_ENV !== 'preview';
  return { url, indexable };
}
