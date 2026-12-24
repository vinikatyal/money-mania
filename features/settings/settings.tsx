'use client';
import { ArrowRight, Database, Download, FileUp, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Empty, Panel, Status, download } from '../../components/ui/index';
import { type Mode, type Snapshot } from '../../lib/domain/model';
import { exportVault } from '../../lib/storage/browser-store';
import { exportLedger } from '../transactions/export-ledger';
import type { RequestAction } from '../workspace/request-action';
export function SettingsPage({
  state,
  mode,
  privacy,
  onMember,
  onOpenVault,
  request,
  busy,
}: {
  state: Snapshot;
  request: RequestAction;
  busy: boolean;
  mode: Mode;
  privacy: boolean;
  onMember?: () => void;
  onOpenVault?: () => void;
}) {
  const [backupError, setBackupError] = useState('');
  return (
    <>
      <Panel
        title="Family members"
        description="Separate transaction ownership by PAN. PANs are masked in this interface."
        action={
          onMember ? (
            <button
              className={
                'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
              }
              onClick={onMember}
            >
              <Plus size={16} /> Add member
            </button>
          ) : onOpenVault ? (
            <button
              className={
                'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
              }
              onClick={onOpenVault}
            >
              Open private vault <ArrowRight size={16} />
            </button>
          ) : undefined
        }
      >
        {state.members.length ? (
          <div
            className={
              'member-list [&>div]:flex [&>div]:py-4.5 [&>div]:px-5 [&>div]:items-center [&>div]:gap-3.5 [&>div]:border-t [&>div]:[border-top-style:solid] [&>div]:border-t-(--border-light) [&>div>div]:flex-1'
            }
          >
            {state.members.map((m) => (
              <div key={m.id}>
                <span
                  className={
                    'avatar w-10.75 h-10.75 grid place-items-center rounded-xl bg-(--soft-blue) text-(--brand) text-lg font-bold'
                  }
                >
                  {m.name[0].toUpperCase()}
                </span>
                <div>
                  <b>{m.name}</b>
                  <small>{privacy ? '••••••••••' : '••••••' + m.pan.slice(-4)}</small>
                </div>
                <Status text="Active" tone="good" />
              </div>
            ))}
          </div>
        ) : (
          <Empty
            text="Add a family member before recording transactions."
            action={
              onMember ? (
                <button
                  className={
                    'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
                  }
                  onClick={onMember}
                >
                  Add member
                </button>
              ) : undefined
            }
          />
        )}
      </Panel>
      <Panel
        title="Local data"
        description="Your workspaces stay in this browser. Back them up before clearing site data."
      >
        {mode === 'real' && (
          <>
            <div
              className={
                'setting-row flex gap-3.75 items-center p-5 border-t [border-top-style:solid] border-t-(--border-light) [&>svg]:text-(--brand) [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-xs [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:max-w-description max-mobile:flex-wrap max-mobile:p-3.75 max-mobile:[&>div]:min-w-43.75 max-mobile:[&_.secondary]:ml-9.5'
              }
            >
              <ShieldCheck size={23} />
              <div>
                <b>Encrypted backup</b>
                <p>
                  Download the complete vault, including transaction history, reversals, balances
                  and quotes. Restore it in another browser with your vault password.
                </p>
              </div>
              <button
                className={
                  'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
                }
                disabled={busy}
                onClick={async () => {
                  setBackupError('');
                  try {
                    download(
                      'moniq-vault.json',
                      JSON.stringify(await exportVault()),
                      'application/json',
                    );
                  } catch (e) {
                    setBackupError((e as Error).message);
                  }
                }}
              >
                <Download size={16} /> Back up vault
              </button>
            </div>
            {!state.members.length && (
              <>
                <div
                  className={
                    'setting-row flex gap-3.75 items-center p-5 border-t [border-top-style:solid] border-t-(--border-light) [&>svg]:text-(--brand) [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-xs [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:max-w-description max-mobile:flex-wrap max-mobile:p-3.75 max-mobile:[&>div]:min-w-43.75 max-mobile:[&_.secondary]:ml-9.5'
                  }
                >
                  <FileUp size={23} />
                  <div>
                    <b>Import existing ledger backup</b>
                    <p>
                      Import a full version-1 ledger JSON from the previous local SQLite app. The
                      file is encrypted immediately and never uploaded.
                    </p>
                  </div>
                  <label
                    className={
                      'secondary upload-label inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) cursor-pointer relative [&_input]:absolute [&_input]:w-full [&_input]:h-full [&_input]:opacity-[0] [&_input]:top-0 [&_input]:right-0 [&_input]:bottom-0 [&_input]:left-0 [&_input]:cursor-pointer [&:focus-within]:[outline:3px_solid_var(--focus)] [&:focus-within]:[outline-offset:3px] min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
                    }
                  >
                    Import JSON
                    <input
                      type="file"
                      accept=".json,application/json"
                      disabled={busy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setBackupError('');
                        try {
                          if (file.size > 50_000_000) throw Error('Backup is too large.');
                          await request(
                            { action: 'restoreLegacy', backup: JSON.parse(await file.text()) },
                            'Ledger imported into private vault',
                          );
                        } catch (e) {
                          setBackupError((e as Error).message);
                        }
                      }}
                    />
                  </label>
                </div>
              </>
            )}
            {backupError && (
              <div
                className={
                  'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
                }
                role="alert"
              >
                {backupError}
              </div>
            )}
          </>
        )}
        <div
          className={
            'setting-row flex gap-3.75 items-center p-5 border-t [border-top-style:solid] border-t-(--border-light) [&>svg]:text-(--brand) [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-xs [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:max-w-description max-mobile:flex-wrap max-mobile:p-3.75 max-mobile:[&>div]:min-w-43.75 max-mobile:[&_.secondary]:ml-9.5'
          }
        >
          <Database size={23} />
          <div>
            <b>JSON snapshot</b>
            <p>
              Active ledger, members, prices and balances. Includes full PANs; store securely. Not a
              database restore file.
            </p>
          </div>
          <button
            className={
              'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
            }
            onClick={() =>
              download(
                `moniq-${mode}-snapshot.json`,
                JSON.stringify(state, null, 2),
                'application/json',
              )
            }
          >
            <Download size={16} /> Export JSON
          </button>
        </div>
        <div
          className={
            'setting-row flex gap-3.75 items-center p-5 border-t [border-top-style:solid] border-t-(--border-light) [&>svg]:text-(--brand) [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-xs [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:max-w-description max-mobile:flex-wrap max-mobile:p-3.75 max-mobile:[&>div]:min-w-43.75 max-mobile:[&_.secondary]:ml-9.5'
          }
        >
          <Wallet size={23} />
          <div>
            <b>Ledger CSV</b>
            <p>Export active transactions in universal Chavanni format, including owner PANs.</p>
          </div>
          <button
            className={
              'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
            }
            onClick={() => exportLedger(state)}
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
        <div
          className={
            'setting-row flex gap-3.75 items-center p-5 border-t [border-top-style:solid] border-t-(--border-light) [&>svg]:text-(--brand) [&>div]:flex-1 [&>div]:min-w-0 [&_p]:text-xs [&_p]:text-(--sub) [&_p]:mt-1 [&_p]:max-w-description max-mobile:flex-wrap max-mobile:p-3.75 max-mobile:[&>div]:min-w-43.75 max-mobile:[&_.secondary]:ml-9.5'
          }
        >
          <ShieldCheck size={23} />
          <div>
            <b>Security</b>
            <p>
              Real portfolio records are encrypted with your vault password. There is no cloud
              account or password recovery. Keep backups secure.
            </p>
          </div>
          <Status text="Local only" />
        </div>
      </Panel>
    </>
  );
}
