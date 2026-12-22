import type { Metadata } from 'next';
import './globals.css';
import './moneymania-theme.css';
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
