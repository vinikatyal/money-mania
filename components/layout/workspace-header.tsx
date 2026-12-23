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
      <header className="topbar">
        <div className="breadcrumb">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            aria-controls="workspace-sidebar"
            onClick={() => setNavOpen(true)}
          >
            <Menu size={22} />
          </button>
          <b>{pages[page].label}</b>
        </div>
        <div className="header-actions">
          <button
            className="icon-button"
            title="Refresh ledger"
            aria-label="Refresh ledger"
            disabled={busy || loading || vaultLocked}
            onClick={() => setRefresh((x) => x + 1)}
          >
            <RefreshCw size={17} />
          </button>
          <button
            className="icon-button"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title="Toggle appearance"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className={'icon-button ' + (privacy ? 'pressed' : '')}
            title="Privacy mode (P)"
            aria-label="Toggle privacy mode"
            aria-pressed={privacy}
            onClick={() => setPrivacy(!privacy)}
          >
            {privacy ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
          <div className="header-divider" />
          <button
            className="workspace-button"
            aria-label={mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
            disabled={busy || loading || vaultBusy}
            onClick={switchMode}
          >
            <span className={mode === 'sample' ? 'amber-dot' : 'green-dot'} />
            <span className="workspace-label">
              {mode === 'sample' ? 'Sample workspace' : 'Real workspace'}
            </span>
            <span className="workspace-label-compact" aria-hidden="true">
              {mode === 'sample' ? 'Sample' : 'Real'}
            </span>
            <ChevronDown size={15} />
          </button>
          {mode === 'real' && vaultKey && (
            <button
              className="icon-button"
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
