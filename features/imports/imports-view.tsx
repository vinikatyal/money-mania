'use client';
import { ArrowRight } from 'lucide-react';
import { Empty, Panel } from '../../components/ui/index';
import { useWorkspace } from '../workspace/workspace-context';
import { Imports } from './import-statements';
export function ImportsView() {
  const { mode, state, privacy, loading, busy, readOnly, request, switchMode, setForm } =
    useWorkspace();
  return readOnly ? (
    <Panel
      title="Import statements into your private vault"
      description="CAS PDFs, broker tradebooks and depository exports stay on this device."
      action={
        <button className="primary" disabled={busy || loading} onClick={switchMode}>
          Open private vault <ArrowRight size={16} />
        </button>
      }
    >
      <Empty text="The sample portfolio is read-only. Unlock or create your private vault to import your own investments." />
    </Panel>
  ) : (
    <Imports
      key={mode}
      maxBytes={8_000_000}
      state={state}
      privacy={privacy}
      request={request}
      busy={busy}
      onMember={() => setForm('member')}
    />
  );
}
