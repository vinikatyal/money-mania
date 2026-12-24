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
    <div
      className={
        'vault-shell min-h-dvh flex flex-col [background:radial-gradient(ellipse_at_15%_80%,_#10b98115,_transparent_55%),_radial-gradient(ellipse_at_90%_20%,_#3b82f610,_transparent_50%),_var(--bg)]'
      }
    >
      <header
        className={
          'vault-topbar flex justify-between items-center gap-3 py-5 px-[clamp(16px,_5vw,_64px)] border-b [border-bottom-style:solid] border-b-(--border) bg-(--surface) max-mobile:py-3.75 max-mobile:px-3.5 max-mobile:gap-2'
        }
      >
        <div
          className={
            'vault-brand flex items-center gap-2.5 [&_.brand-name]:whitespace-nowrap max-mobile:gap-1.25 max-mobile:[&_.brand-name]:text-xl max-mobile:[&_.brandmark]:w-8.5 max-mobile:[&_.brandmark]:h-8.5 max-mobile:[&_.brandmark]:rounded-card-sm max-narrow:[&_.brand-name]:text-lg'
          }
        >
          <div
            className={
              'brandmark grid place-items-center shadow-none w-10 h-10 text-[#bdf1df] bg-transparent rounded-none shrink-0 [&_svg]:w-full [&_svg]:h-full'
            }
          >
            <BrandMark />
          </div>
          <span
            className={
              'brand-name leading-vault block text-(--ink) [&_span]:text-[#10b981] text-3xl font-extrabold tracking-brand [&_.brand-i]:text-[inherit] [&_.brand-i]:relative'
            }
          >
            Mon
            <span
              className={
                "brand-i [&::before]:[content:''] [&::before]:absolute [&::before]:w-[0.19em] [&::before]:h-[0.19em] [&::before]:bg-(--moniq-emerald) [&::before]:rounded-circle [&::before]:top-[0.13em] [&::before]:left-[50%] [&::before]:[transform:translateX(-50%)]"
              }
            >
              i
            </span>
            q
          </span>
        </div>
        <div className={'vault-top-actions flex items-center gap-2.5 max-mobile:gap-1.25'}>
          <button
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
            }
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title="Toggle appearance"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <button
            className={
              'secondary vault-demo inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4 max-mobile:text-xs max-mobile:py-2 max-mobile:px-2.5 max-mobile:[&_svg]:hidden'
            }
            disabled={busy || vaultBusy || loading}
            onClick={switchMode}
          >
            View demo <ArrowRight size={16} />
          </button>
        </div>
      </header>
      <main
        className={
          'vault-main m-0 min-h-0 flex-1 grid place-items-center pt-8.75 pb-13.5 px-4.5 max-mobile:pt-6 max-mobile:pb-9 max-mobile:px-3.5'
        }
        id="main-content"
      >
        <div className={'vault-stage w-full max-w-vault'}>
          {vaultKnown === null ? (
            <div
              className={'vault-loading text-(--sub) flex justify-center gap-2.5 items-center'}
              role="status"
            >
              <div
                className={
                  'spinner w-5.5 h-5.5 border-2 border-solid border-r-(--border) border-b-(--border) border-l-(--border) border-t-(--brand) rounded-circle animate-[spin_0.8s_linear_infinite]'
                }
              />{' '}
              Checking your device…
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
