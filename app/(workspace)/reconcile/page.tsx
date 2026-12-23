import type { Metadata } from 'next';
import { ReconcileView } from '../../../features/reconciliation/reconcile-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.reconcile.label,
  description: pages.reconcile.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ReconcileView />;
}
