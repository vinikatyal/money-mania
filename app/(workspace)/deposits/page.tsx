import type { Metadata } from 'next';
import { DepositsView } from '../../../features/finance/deposits-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.deposits.label,
  description: pages.deposits.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <DepositsView />;
}
