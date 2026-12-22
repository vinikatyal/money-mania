import type { Metadata } from 'next';
import './globals.css';
import './moneymania-theme.css';
// A per-request CSP nonce must match the dynamically rendered Next hydration scripts.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'MoneyMania — Portfolio workbench',
  description: 'Local-first household portfolio and ledger',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
