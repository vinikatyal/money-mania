import type { Metadata } from 'next';
import { SettingsView } from '../../../features/settings/settings-view';
import { pages } from '../../../features/workspace/navigation';
export const metadata: Metadata = {
  title: pages.settings.label,
  description: pages.settings.description,
  robots: { index: false, follow: false },
};
export default function Page() {
  return <SettingsView />;
}
