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
        <button
          className={
            "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
          }
          disabled={busy || loading}
          onClick={switchMode}
        >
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
