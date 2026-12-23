import type { Metadata } from 'next';
import { HoldingsView } from '../../../features/portfolio/holdings-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.holdings.label,
  description: pages.holdings.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <HoldingsView />;
}
