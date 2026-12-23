'use client';
import { useWorkspace } from '../workspace/workspace-context';
import { Tax } from './gains-income';
export function TaxView() {
  const { privacy, result, name } = useWorkspace();
  return <Tax result={result} privacy={privacy} name={name} />;
}
