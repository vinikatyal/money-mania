'use client';
import { AlertCircle, ArrowRight, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { VaultScreen } from '../../features/vault/vault-screen';
import { pages } from '../../features/workspace/navigation';
import { useWorkspace } from '../../features/workspace/workspace-context';
import { WorkspaceOverlays } from '../../features/workspace/workspace-overlays';
import { WorkspaceHeader } from './workspace-header';
import { WorkspaceScopes } from './workspace-scopes';
import { WorkspaceSidebar } from './workspace-sidebar';
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const {
    mode,
    state,
    page,
    loading,
    busy,
    error,
    form,
    navOpen,
    vaultLocked,
    readOnly,
    selectedHolding,
    add,
    switchMode,
    setError,
    setNavOpen,
  } = useWorkspace();
  if (vaultLocked) return <VaultScreen />;
  return (
    <div className={'workspace' + (page === 'chat' ? ' workspace-chat' : '')}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <WorkspaceSidebar />
      {navOpen && (
        <button
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      )}
      <main id="main-content">
        <WorkspaceHeader />
        {page === 'chat' ? (
          loading ? (
            <div className="loading">
              <div className="spinner" /> Opening Moniq…
            </div>
          ) : (
            children
          )
        ) : (
          <>
            <div className="content">
              {mode === 'sample' && (
                <div className="sample-banner">
                  <span>
                    <AlertCircle size={17} /> Read-only sample — fictional holdings. Your real
                    portfolio stays encrypted on this device.
                  </span>
                  <button disabled={busy || loading} onClick={switchMode}>
                    Open private vault <ArrowRight size={16} />
                  </button>
                </div>
              )}
              <div className="page-heading">
                <div>
                  <h1>{page === 'overview' ? 'Your portfolio' : pages[page].label}</h1>
                  <p>
                    {mode === 'sample' && page === 'overview'
                      ? 'Moniq helps you track household investments, import CAS and broker statements, and understand your portfolio privately.'
                      : pages[page].description}
                  </p>
                </div>
                {!readOnly &&
                  (page === 'overview' || page === 'holdings' || page === 'transactions') && (
                    <button className="primary add-button" disabled={loading || busy} onClick={add}>
                      <Plus size={19} /> Add transaction
                    </button>
                  )}
              </div>
              {!vaultLocked && !['imports', 'settings'].includes(page) && <WorkspaceScopes />}
              {error && !form && !selectedHolding && (
                <div className="error" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                  <button
                    className="icon-button"
                    aria-label="Dismiss error"
                    onClick={() => setError('')}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              {loading ? (
                <div className="loading">
                  <div className="spinner" /> Loading ledger…
                </div>
              ) : (
                <>{children}</>
              )}
            </div>
            <footer>
              <span>Moniq · On-device portfolio</span>
              <span>
                {mode === 'sample' ? 'Sample data' : 'Private local ledger'} ·{' '}
                {state.members.length} member
                {state.members.length === 1 ? '' : 's'}
              </span>
            </footer>
          </>
        )}
      </main>
      <WorkspaceOverlays />
    </div>
  );
}
