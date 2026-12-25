import type { Metadata } from 'next';
import { NpsView } from '../../../features/finance/nps-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.nps.label,
  description: pages.nps.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <NpsView />;
}
