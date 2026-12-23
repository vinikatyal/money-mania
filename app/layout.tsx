import type { Metadata } from 'next';
import './globals.css';
import './moneymania-theme.css';
// A per-request CSP nonce must match the dynamically rendered Next hydration scripts.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Moniq — Know your money',
  description:
    'Know your money. Your private, on-device household portfolio, statements, and investments.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
