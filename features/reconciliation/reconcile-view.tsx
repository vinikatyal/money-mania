'use client';
import { useWorkspace } from '../workspace/workspace-context';
import { Reconcile } from './reconcile';
export function ReconcileView() {
  const { state, member, bucket, privacy, readOnly, name, addBalance } = useWorkspace();
  return (
    <Reconcile
      state={state}
      member={member}
      bucket={bucket}
      privacy={privacy}
      name={name}
      onAdd={readOnly ? undefined : addBalance}
    />
  );
}
