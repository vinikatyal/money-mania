import type { Metadata } from 'next';
import { PerformanceView } from '../../../features/finance/performance-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.performance.label,
  description: pages.performance.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <PerformanceView />;
}
