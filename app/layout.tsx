import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { getSiteConfig, siteDescription, siteName, siteTitle } from '../lib/seo/site-metadata';
import './styles/globals.css';
// A per-request CSP nonce must match the dynamically rendered Next hydration scripts.
export const dynamic = 'force-dynamic';
const { url, indexable } = getSiteConfig();
const socialImage = {
  url: '/moniq-social.png',
  width: 1200,
  height: 630,
  alt: 'Moniq — Know your money. Your portfolio, privately.',
};
export const metadata: Metadata = {
  metadataBase: url ?? new URL('http://localhost:3000'),
  applicationName: siteName,
  title: { default: siteTitle, template: '%s | Moniq' },
  description: siteDescription,
  alternates: url ? { canonical: url.href } : undefined,
  robots: { index: indexable, follow: indexable },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName,
    title: siteTitle,
    description: siteDescription,
    url: url?.href,
    images: [socialImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteTitle,
    description: siteDescription,
    images: [socialImage],
  },
  appleWebApp: { capable: true, title: siteName, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e6f7f0' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1b2a' },
  ],
};
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: siteName,
    description: siteDescription,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    ...(url ? { url: url.href, image: new URL('/moniq-social.png', url).href } : {}),
    featureList: [
      'CAS and broker statement imports',
      'Household portfolio tracking',
      'FIFO gains and income',
      'Encrypted on-device storage',
    ],
  };
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          nonce={nonce}
          // Browsers hide the nonce attribute in the DOM; the .nonce property retains it.
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
          }}
        />
        {children}
        <noscript>
          Moniq is a private household portfolio tracker. Import supported CAS and broker
          statements, review investments and profit and loss, and store your portfolio encrypted on
          this device. Enable JavaScript to open your local vault.
        </noscript>
      </body>
    </html>
  );
}
