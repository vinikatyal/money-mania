import type { Metadata } from 'next';
import { PricesView } from '../../../features/finance/prices-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.prices.label,
  description: pages.prices.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <PricesView />;
}
