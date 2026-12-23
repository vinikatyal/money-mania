import type { Metadata } from 'next';
import { HealthView } from '../../../features/reports/health-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.health.label,
  description: pages.health.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <HealthView />;
}
