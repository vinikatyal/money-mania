'use client';
import { createContext, useContext, type ReactNode } from 'react';
import { useWorkspaceController } from './use-workspace';
const WorkspaceContext = createContext<ReturnType<typeof useWorkspaceController> | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const workspace = useWorkspaceController();
  return <WorkspaceContext.Provider value={workspace}>{children}</WorkspaceContext.Provider>;
}
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw Error('Workspace components require WorkspaceProvider.');
  return context;
}
