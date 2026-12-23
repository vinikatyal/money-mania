import type { Metadata } from 'next';
import { ChatView } from '../../../features/chat/chat-view';
export const metadata: Metadata = {
  title: 'Ask Moniq',
  description:
    'A little clarity for your portfolio. Explore your investments and add statements with Moniq.',
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ChatView />;
}
