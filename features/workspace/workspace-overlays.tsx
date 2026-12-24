'use client';
import { CheckCircle2, X } from 'lucide-react';
import { HoldingDrawer } from '../portfolio/holding-drawer';
import { EntryDialog } from '../transactions/entry-dialog';
import { useWorkspace } from './workspace-context';
export function WorkspaceOverlays() {
  const {
    mode,
    state,
    member,
    privacy,
    busy,
    toast,
    form,
    readOnly,
    closeForm,
    closeHolding,
    selectedHolding,
    name,
    request,
    setToast,
  } = useWorkspace();
  return (
    <>
      {selectedHolding && (
        <HoldingDrawer
          key={selectedHolding.key}
          holding={selectedHolding}
          privacy={privacy}
          name={name}
          request={request}
          busy={busy}
          readOnly={readOnly}
          close={closeHolding}
        />
      )}
      {form && !readOnly && (
        <EntryDialog
          key={form}
          form={form}
          state={state}
          mode={mode}
          member={member}
          request={request}
          busy={busy}
          close={closeForm}
        />
      )}
      {toast && (
        <div
          className={
            'toast fixed z-80 bottom-6 right-6 bg-(--surface) border border-solid border-(--border) rounded-card text-(--ink) shadow-toast flex items-center gap-3 py-3.25 px-3.75 font-semibold [&>svg]:text-(--positive) [&_.icon-button]:w-8 [&_.icon-button]:h-8 max-mobile:bottom-3 max-mobile:right-3 max-mobile:left-3 max-mobile:justify-between'
          }
          role="status"
        >
          <CheckCircle2 size={19} />
          {toast}
          <button
            aria-label="Dismiss notification"
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
            }
            onClick={() => setToast('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
