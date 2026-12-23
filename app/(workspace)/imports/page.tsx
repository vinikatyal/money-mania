import type { Metadata } from 'next';
import { ImportsView } from '../../../features/imports/imports-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.imports.label,
  description: pages.imports.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ImportsView />;
}
