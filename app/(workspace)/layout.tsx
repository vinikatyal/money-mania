import { WorkspaceShell } from '../../components/layout/workspace-shell';
import { WorkspaceProvider } from '../../features/workspace/workspace-context';
export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <WorkspaceShell>{children}</WorkspaceShell>
    </WorkspaceProvider>
  );
}
