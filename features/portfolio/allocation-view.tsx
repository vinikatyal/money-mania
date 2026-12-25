'use client';
import { TargetAllocation } from '../finance/target-allocation';
import { useWorkspace } from '../workspace/workspace-context';
import { LookThrough } from '../finance/look-through';
import { Allocation } from './allocation';
export function AllocationView() {
  const { privacy, holdings } = useWorkspace();
  return (
    <div className="flex flex-col gap-6">
      <Allocation holdings={holdings} privacy={privacy} />
      <TargetAllocation />
      <LookThrough />
    </div>
  );
}
