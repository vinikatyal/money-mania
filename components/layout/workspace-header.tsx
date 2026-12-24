'use client';
import { ChevronDown, Eye, EyeOff, Lock, Menu, Moon, RefreshCw, Sun } from 'lucide-react';
import { pages } from '../../features/workspace/navigation';
import { useWorkspace } from '../../features/workspace/workspace-context';
export function WorkspaceHeader() {
  const {
    mode,
    page,
    privacy,
    dark,
    loading,
    busy,
    navOpen,
    vaultKey,
    vaultBusy,
    vaultLocked,
    lockVault,
    switchMode,
    setPrivacy,
    setDark,
    setNavOpen,
    setRefresh,
  } = useWorkspace();
  return (
    <>
      <header
        className={
          'topbar flex items-center justify-between sticky top-0 z-20 gap-3 bg-(--bg) border-b [border-bottom-style:solid] border-b-(--border) h-16 py-0 px-8 max-laptop:px-5.5 max-mobile:h-15 max-mobile:px-2.25 max-mobile:gap-1'
        }
      >
        <div
          className={
            'breadcrumb flex items-center text-(--sub) gap-2.25 text-sm [&_b]:text-(--ink) max-mobile:gap-0.75 max-mobile:[&_b]:overflow-hidden max-mobile:[&_b]:text-ellipsis max-mobile:[&_b]:whitespace-nowrap max-mobile:min-w-0 max-mobile:[&_b]:max-w-breadcrumb-mobile [&_b]:text-base [&_b]:font-demibold max-mobile:[&_.icon-button]:min-w-9 max-mobile:[&_.icon-button]:w-9 max-mobile:[&_.icon-button]:min-h-10'
          }
        >
          <button
            className={
              'icon-button mobile-menu hidden items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) max-nav:inline-flex max-nav:-ml-1.5 rounded-circle min-w-10.5 min-h-10.5'
            }
            aria-label="Open navigation"
            aria-expanded={navOpen}
            aria-controls="workspace-sidebar"
            onClick={() => setNavOpen(true)}
          >
            <Menu size={22} />
          </button>
          <b>{pages[page].label}</b>
        </div>
        <div
          className={
            'header-actions flex items-center max-mobile:[&_.icon-button]:h-10 max-mobile:shrink-0 gap-2 max-mobile:gap-0 max-mobile:[&_.icon-button]:min-w-9 max-mobile:[&_.icon-button]:w-9 max-mobile:[&_.icon-button]:min-h-10'
          }
        >
          <button
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
            }
            title="Refresh ledger"
            aria-label="Refresh ledger"
            disabled={busy || loading || vaultLocked}
            onClick={() => setRefresh((x) => x + 1)}
          >
            <RefreshCw size={17} />
          </button>
          <button
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
            }
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title="Toggle appearance"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5 ' +
              (privacy ? 'pressed' : '')
            }
            title="Privacy mode (P)"
            aria-label="Toggle privacy mode"
            aria-pressed={privacy}
            onClick={() => setPrivacy(!privacy)}
          >
            {privacy ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
          <div
            className={
              'header-divider h-6.25 w-0.25 bg-(--border) my-0 mx-1 max-mobile:mx-0.5 max-mobile:hidden'
            }
          />
          <button
            className={
              'workspace-button inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) text-xs py-2 px-2.75 min-h-9.75 [&_svg]:text-(--sub) max-mobile:text-caption-lg max-mobile:gap-1.25 max-mobile:[&_svg]:w-3 max-mobile:[&_svg]:m-0 rounded-pill-lg max-mobile:min-h-10 max-mobile:py-1.75 max-mobile:px-2'
            }
            aria-label={mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
            disabled={busy || loading || vaultBusy}
            onClick={switchMode}
          >
            <span
              className={
                mode === 'sample'
                  ? 'amber-dot inline-block w-2 h-2 rounded-circle shrink-0 [background:#db9b24]'
                  : 'green-dot inline-block w-2 h-2 rounded-circle shrink-0 [background:#18b786]'
              }
            />
            <span className={'workspace-label max-mobile:hidden'}>
              {mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
            </span>
            <span className={'workspace-label-compact hidden max-mobile:inline'} aria-hidden="true">
              {mode === 'sample' ? 'Sample' : 'Real'}
            </span>
            <ChevronDown size={15} />
          </button>
          {mode === 'real' && vaultKey && (
            <button
              className={
                'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
              }
              title="Lock private vault"
              aria-label="Lock vault"
              disabled={busy || loading || vaultBusy}
              onClick={lockVault}
            >
              <Lock size={18} />
            </button>
          )}
        </div>
      </header>
    </>
  );
}
