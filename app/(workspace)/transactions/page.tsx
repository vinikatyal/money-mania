import type { Metadata } from 'next';
import { TransactionsView } from '../../../features/transactions/transactions-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.transactions.label,
  description: pages.transactions.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <TransactionsView />;
}
