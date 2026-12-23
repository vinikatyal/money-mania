'use client';
import { useWorkspace } from '../workspace/workspace-context';
import { Overview } from './overview';
export function OverviewView() {
  const {
    state,
    privacy,
    dark,
    readOnly,
    scoped,
    scopedBalances,
    result,
    holdings,
    name,
    go,
    add,
    setSelected,
  } = useWorkspace();
  return (
    <Overview
      entries={scoped}
      balances={scopedBalances}
      quotes={state.quotes}
      result={result}
      holdings={holdings}
      privacy={privacy}
      dark={dark}
      name={name}
      go={go}
      select={setSelected}
      add={readOnly ? undefined : add}
    />
  );
}
