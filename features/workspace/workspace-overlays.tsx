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
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          {toast}
          <button
            aria-label="Dismiss notification"
            className="icon-button"
            onClick={() => setToast('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
