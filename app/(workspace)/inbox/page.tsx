import type { Metadata } from 'next';
import { InboxView } from '../../../features/finance/inbox-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.inbox.label,
  description: pages.inbox.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <InboxView />;
}
