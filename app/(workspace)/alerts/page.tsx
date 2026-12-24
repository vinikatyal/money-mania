import type { Metadata } from 'next';
import { AlertsView } from '../../../features/finance/alerts-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.alerts.label,
  description: pages.alerts.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <AlertsView />;
}
