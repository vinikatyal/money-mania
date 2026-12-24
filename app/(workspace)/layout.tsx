import { WorkspaceShell } from '../../components/layout/workspace-shell';
import { WorkspaceProvider } from '../../features/workspace/workspace-context';
import { ChatAgentProvider } from '../../features/chat/chat-agent-context';
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <ChatAgentProvider>
        <WorkspaceShell>{children}</WorkspaceShell>
      </ChatAgentProvider>
    </WorkspaceProvider>
  );
}
