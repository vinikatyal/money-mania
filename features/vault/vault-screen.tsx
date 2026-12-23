'use client';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import { BrandMark } from '../../components/brand/brand-mark';
import { useWorkspace } from '../workspace/workspace-context';
import { VaultAccess } from './vault-access';
export function VaultScreen() {
  const {
    dark,
    loading,
    busy,
    vaultKnown,
    vaultError,
    vaultBusy,
    switchMode,
    accessVault,
    setDark,
  } = useWorkspace();
  return (
    <div className="vault-shell">
      <header className="vault-topbar">
        <div className="vault-brand">
          <div className="brandmark">
            <BrandMark />
          </div>
          <span className="brand-name">
            Mon<span className="brand-i">i</span>q
          </span>
        </div>
        <div className="vault-top-actions">
          <button
            className="icon-button"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title="Toggle appearance"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            className="secondary vault-demo"
            disabled={busy || vaultBusy || loading}
            onClick={switchMode}
          >
            View demo <ArrowRight size={16} />
          </button>
        </div>
      </header>
      <main className="vault-main" id="main-content">
        <div className="vault-stage">
          {vaultKnown === null ? (
            <div className="vault-loading" role="status">
              <div className="spinner" /> Checking your device…
            </div>
          ) : (
            <VaultAccess
              exists={vaultKnown}
              busy={vaultBusy}
              error={vaultError}
              onAccess={accessVault}
            />
          )}
        </div>
      </main>
    </div>
  );
}
