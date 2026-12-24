'use client';
import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from 'react';
import { readPreference, writePreference } from '../../lib/utils/preferences';
import { useWorkspace } from '../workspace/workspace-context';
import { agentReducer, initialAgentState } from './chat-agent-state';
import { ChatImportDialog } from './chat-import-dialog';
import { companions, type CompanionId } from './companion-avatar';

function useAgentController() {
  const { mode, member, bucket, vaultLocked } = useWorkspace();
  const scope = JSON.stringify([mode, member, bucket, vaultLocked]);
  const [stored, dispatch] = useReducer(agentReducer, scope, initialAgentState);
  const state = stored.scope === scope ? stored : initialAgentState(scope);
  const [companion, setCompanion] = useState<CompanionId>('owl');
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  useEffect(() => {
    dispatch({ type: 'reset', scope });
    setImportOpen(false);
    setOpen(false);
  }, [scope]);
  useEffect(() => {
    const saved = readPreference('moniq-companion');
    if (companions.some((item) => item.id === saved)) setCompanion(saved as CompanionId);
  }, []);
  function chooseCompanion(id: CompanionId) {
    setCompanion(id);
    writePreference('moniq-companion', id);
  }
  return { state, dispatch, companion, chooseCompanion, open, setOpen, importOpen, setImportOpen };
}

const AgentContext = createContext<ReturnType<typeof useAgentController> | null>(null);

export function ChatAgentProvider({ children }: { children: ReactNode }) {
  const agent = useAgentController();
  const { vaultLocked } = useWorkspace();
  return (
    <AgentContext.Provider value={agent}>
      {children}
      {agent.importOpen && !vaultLocked && (
        <ChatImportDialog onClose={() => agent.setImportOpen(false)} />
      )}
    </AgentContext.Provider>
  );
}

export function useChatAgent() {
  const context = useContext(AgentContext);
  if (!context) throw Error('Moniq requires ChatAgentProvider.');
  return context;
}
