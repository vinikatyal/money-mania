'use client';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { BrandMark } from '../../components/brand/brand-mark';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { Imports } from '../imports/import-statements';
import { useWorkspace } from '../workspace/workspace-context';
export function ChatImportDialog({ onClose }: { onClose: () => void }) {
  const { busy, readOnly, loading, switchMode, state, privacy, request, setForm } = useWorkspace();
  return (
    <DialogFrame
      title="Bring your money into focus"
      description="Add a statement to your private portfolio."
      close={() => {
        if (!busy) onClose();
      }}
    >
      <div className={'chat-import-body p-5 [&_.panel]:mb-3'}>
        {readOnly ? (
          <div
            className={
              'chat-import-gate text-center p-5 [&_h3]:text-heading-lg [&_h3]:leading-compact [&_p]:text-(--sub) [&_p]:mt-3.75 [&_p]:mb-6 [&_p]:mx-auto [&_p]:max-w-prose-small [&_p]:leading-prose [&_.primary]:my-0 [&_.primary]:mx-auto max-phone:p-1.25'
            }
          >
            <div
              className={
                'chat-greeting-mark w-16.75 h-16.75 mt-0 mb-5.25 mx-auto relative grid place-items-center rounded-panel-lg bg-(--surface) border border-solid border-(--chat-line) shadow-greeting [&>svg]:w-11.25 [&>svg]:h-11.25 max-tablet:mb-4.5 max-phone:h-14 max-phone:w-14 max-phone:rounded-panel-sm max-phone:[&>svg]:w-9.5 max-phone:[&>svg]:h-9.5'
              }
            >
              <BrandMark />
            </div>
            <h3>Your statements deserve a private space.</h3>
            <p>
              You’re exploring the sample portfolio. Open your private vault to import real
              statements. Files will be processed locally, and you can review every record before
              saving.
            </p>
            <button
              className={
                "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
              }
              disabled={busy || loading}
              onClick={() => {
                onClose();
                switchMode();
              }}
            >
              <LockKeyhole size={16} /> Open private vault <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <Imports
            state={state}
            privacy={privacy}
            request={request}
            busy={busy}
            onMember={() => {
              onClose();
              setForm('member');
            }}
          />
        )}
      </div>
    </DialogFrame>
  );
}
