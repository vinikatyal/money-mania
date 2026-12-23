import type { Metadata } from 'next';
import { TaxView } from '../../../features/reports/tax-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.tax.label,
  description: pages.tax.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <TaxView />;
}
