import type { Metadata } from 'next';
import { AllocationView } from '../../../features/portfolio/allocation-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.allocation.label,
  description: pages.allocation.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AllocationView />;
}
