'use client';
import { useWorkspace } from '../workspace/workspace-context';
import { Allocation } from './allocation';
export function AllocationView() {
  const { privacy, holdings } = useWorkspace();
  return <Allocation holdings={holdings} privacy={privacy} />;
}
