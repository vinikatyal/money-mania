'use client';
import { useWorkspace } from '../workspace/workspace-context';
import { SettingsPage } from './settings';
export function SettingsView() {
  const { mode, state, privacy, busy, readOnly, request, switchMode, setForm } = useWorkspace();
  return (
    <SettingsPage
      request={request}
      busy={busy}
      state={state}
      mode={mode}
      privacy={privacy}
      onMember={readOnly ? undefined : () => setForm('member')}
      onOpenVault={readOnly ? switchMode : undefined}
    />
  );
}
