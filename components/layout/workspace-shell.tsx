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
    <div
      className={
        'workspace flex min-h-dvh' +
        (page === 'chat'
          ? " workspace-chat [--chat-paper:#fcfdfb] [--chat-line:#e3ebe5] [--chat-soft:#f2f6f1] [--chat-ink:#152f32] [--chat-muted:#6e7f7b] [&>main]:h-dvh [&>main]:min-h-0 [&>main]:flex [&>main]:flex-col [&>main]:overflow-hidden [&_.topbar]:shrink-0 [&_.topbar]:bg-(--surface) [:root[data-theme='dark']_&]:[--chat-paper:#0c1c29] [:root[data-theme='dark']_&]:[--chat-line:#273e49] [:root[data-theme='dark']_&]:[--chat-soft:#152d38] [:root[data-theme='dark']_&]:[--chat-ink:#e0eeeb] [:root[data-theme='dark']_&]:[--chat-muted:#9bb4b7]"
          : '')
      }
    >
      <a
        className={
          'skip-link fixed left-2.5 top-2.5 [transform:translateY(-150%)] py-2.5 px-3.75 rounded-lg bg-(--surface) text-(--ink) z-100 [&:focus]:[transform:translateY(0)]'
        }
        href="#main-content"
      >
        Skip to content
      </a>
      <WorkspaceSidebar />
      {navOpen && (
        <button
          className={
            'nav-backdrop hidden max-nav:block max-nav:fixed max-nav:top-0 max-nav:right-0 max-nav:bottom-0 max-nav:left-0 max-nav:[background:#0b142b85] max-nav:z-29 max-nav:rounded-none'
          }
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      )}
      <main id="main-content">
        <WorkspaceHeader />
        {page === 'chat' ? (
          loading ? (
            <div className={'loading min-h-95 flex items-center justify-center gap-3 text-(--sub)'}>
              <div
                className={
                  'spinner w-5.5 h-5.5 border-2 border-solid border-r-(--border) border-b-(--border) border-l-(--border) border-t-(--brand) rounded-circle animate-[spin_0.8s_linear_infinite]'
                }
              />{' '}
              Opening Moniq…
            </div>
          ) : (
            children
          )
        ) : (
          <>
            <div
              className={
                'content w-full my-0 mx-auto flex-1 flex flex-col max-w-workspace pt-5 pb-10 px-8 gap-4.5 max-laptop:pt-6 max-laptop:pb-8 max-laptop:px-5.5 max-mobile:pt-4.5 max-mobile:px-3.5 max-mobile:gap-4'
              }
            >
              {mode === 'sample' && (
                <div
                  className={
                    'sample-banner flex items-center justify-between gap-3 text-(--ink) leading-normal [&>span]:flex [&>span]:items-center [&>span]:gap-2 [&_button]:flex [&_button]:items-center [&_button]:gap-2 [&>span>svg]:text-(--brand) [&_button]:font-semibold [&_button]:text-xs [&_button]:text-(--brand) [&_button]:whitespace-nowrap [&_button:hover]:underline max-mobile:items-start max-mobile:flex-col max-mobile:[&>span]:items-start max-mobile:[&_span]:text-label-lg border-0 border-none border-current rounded-card-lg bg-(--soft-blue) py-1.75 px-3.75 text-xs [&_button]:min-h-8.5 [&_button]:py-1.5 [&_button]:px-2.5 [&_button]:rounded-panel [&_button]:bg-(--surface) max-mobile:py-2.5 max-mobile:px-3.25 max-mobile:gap-2 max-mobile:[&_button]:px-2.75 max-mobile:[&_button]:[align-self:flex-start]'
                  }
                >
                  <span>
                    <AlertCircle size={17} /> Read-only sample — fictional holdings. Your real
                    portfolio stays encrypted on this device.
                  </span>
                  <button disabled={busy || loading} onClick={switchMode}>
                    Open private vault <ArrowRight size={16} />
                  </button>
                </div>
              )}
              <div
                className={
                  'page-heading flex justify-between items-center gap-5 pt-0.5 pb-0 px-0 [&_p]:text-(--sub) max-mobile:items-start max-mobile:flex-wrap max-mobile:gap-3.5 max-mobile:pt-0 [&_h1]:text-hero-sm [&_h1]:font-display [&_h1]:tracking-page [&_h1]:leading-page [&_p]:text-base [&_p]:mt-2 max-nav:[&_h1]:text-display-lg max-mobile:[&_h1]:text-display-sm max-mobile:[&_h1]:tracking-page-mobile max-mobile:[&_p]:text-sm'
                }
              >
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
                    <button
                      className={
                        "primary add-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) h-11 max-mobile:text-sm [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
                      }
                      disabled={loading || busy}
                      onClick={add}
                    >
                      <Plus size={19} /> Add transaction
                    </button>
                  )}
              </div>
              {!vaultLocked && !['imports', 'settings'].includes(page) && <WorkspaceScopes />}
              {error && !form && !selectedHolding && (
                <div
                  className={
                    'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
                  }
                  role="alert"
                >
                  <AlertCircle size={18} />
                  <span>{error}</span>
                  <button
                    className={
                      'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
                    }
                    aria-label="Dismiss error"
                    onClick={() => setError('')}
                  >
                    <X size={16} />
                  </button>
                </div>
              )}
              {loading ? (
                <div
                  className={'loading min-h-95 flex items-center justify-center gap-3 text-(--sub)'}
                >
                  <div
                    className={
                      'spinner w-5.5 h-5.5 border-2 border-solid border-r-(--border) border-b-(--border) border-l-(--border) border-t-(--brand) rounded-circle animate-[spin_0.8s_linear_infinite]'
                    }
                  />{' '}
                  Loading ledger…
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
