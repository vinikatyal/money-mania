'use client';
import { Eye, EyeOff, FileUp, LockKeyhole, ShieldCheck } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Field, Panel } from '../../components/ui/index';
export function VaultAccess({
  exists,
  busy,
  error,
  onAccess,
}: {
  exists: boolean;
  busy: boolean;
  error: string;
  onAccess: (password: string, backup?: File) => Promise<void>;
}) {
  const [restore, setRestore] = useState(false),
    [backup, setBackup] = useState<File | null>(null),
    [formError, setFormError] = useState(''),
    [showPassword, setShowPassword] = useState(false);
  // A vault unlock is not a website login. Keep input values out of React
  // state, persistent browser storage, URL parameters and native form submits.
  const passwordInput = useRef<HTMLInputElement>(null);
  const confirmInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  function clearPasswords() {
    if (passwordInput.current) passwordInput.current.value = '';
    if (confirmInput.current) confirmInput.current.value = '';
    setShowPassword(false);
  }
  async function access() {
    if (busy || submitting.current) return;
    setFormError('');
    const password = passwordInput.current?.value || '';
    const confirm = confirmInput.current?.value || '';
    if (!password || password.length > 1024 || (!exists && !restore && password.length < 12)) {
      setFormError(
        exists || restore
          ? 'Enter your vault password.'
          : 'Use a password with at least 12 characters.',
      );
      return;
    }
    if (!exists && !restore && password !== confirm) {
      clearPasswords();
      setFormError('Passwords do not match. Enter both passwords again.');
      return;
    }
    if (restore && !backup) {
      setFormError('Select an encrypted Moniq backup.');
      return;
    }
    submitting.current = true;
    clearPasswords();
    try {
      await onAccess(password, restore ? backup || undefined : undefined);
    } finally {
      submitting.current = false;
    }
  }
  function onPasswordKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void access();
    }
  }
  return (
    <div
      className={
        "vault-access w-full [&_.panel-header]:pt-0 [&_.panel-header]:px-0 [&_.panel-header_p]:text-base [&_.panel-header_p]:leading-normal [&_.panel-header_p]:mt-2 [&_.vault-credentials]:grid [&_.field_input]:min-w-0 [&_.field_input]:text-lg [&_.field_input[type='file']]:h-auto [&_.field_input[type='file']]:min-h-12 [&_.field_input[type='file']]:p-2.5 [&_.field_input[type='file']]:text-sm [&_.primary]:justify-center [&_.vault-credentials_.secondary]:justify-center [&_.footnote]:mt-1.5 [&_.footnote]:mb-0 [&_.footnote]:mx-0 [&_.footnote]:pt-4.5 [&_.footnote]:pb-0 [&_.footnote]:px-0 [&_.footnote]:border-t [&_.footnote]:[border-top-style:solid] [&_.footnote]:border-t-(--border) [&_.footnote]:text-xs [&_.footnote]:leading-note m-0 max-w-[none] [&_.panel]:[--panel-padding:var(--spacing-vault-inset)] [&_.panel]:rounded-vault [&_.panel]:shadow-vault [&_.panel-header_h2]:text-title-lg [&_.panel-header_h2]:leading-vault [&_.panel-header_h2]:font-display [&_.panel-header_h2]:tracking-title [&_.panel-header]:pb-5 [&_.vault-credentials]:gap-4.25 [&_.field_input]:h-12.5 [&_.primary]:min-h-12.5 [&_.primary]:rounded-pill [&_.vault-credentials_.secondary]:min-h-11.5 [&_.vault-credentials_.secondary]:rounded-pill [&_.vault-credentials_.secondary]:text-sm max-mobile:[&_.panel]:[--panel-padding:var(--spacing-vault-mobile-inset)] max-mobile:[&_.panel]:rounded-panel-lg max-mobile:[&_.panel-header_h2]:text-title"
      }
    >
      <Panel
        className="vault-card"
        title={
          exists
            ? 'Unlock your private vault'
            : restore
              ? 'Restore your encrypted vault'
              : 'Create your private vault'
        }
        description={
          exists
            ? 'Enter your local password to open your portfolio.'
            : 'Financial data is encrypted and stored in this browser. No account or server database is needed.'
        }
      >
        <div
          className={
            'vault-shield flex gap-2.5 items-center mt-0 mb-5 mx-0 text-sm bg-(--soft-blue) text-(--ink) rounded-card p-3'
          }
        >
          <ShieldCheck size={22} />
          <span>On-device storage · encrypted at rest</span>
        </div>
        <div
          className="vault-credentials"
          key={restore ? 'restore' : 'vault'}
          role="group"
          aria-label="Local vault access"
        >
          {restore && !exists && (
            <Field label="Encrypted backup file">
              <input
                type="file"
                accept=".json,application/json"
                required
                disabled={busy}
                onChange={(e) => setBackup(e.target.files?.[0] || null)}
              />
            </Field>
          )}
          <div
            className={
              'field flex flex-col gap-1.75 min-w-0 [&_input]:w-full [&_input]:h-11 [&_select]:w-full [&_select]:h-11 max-mobile:[&_input]:min-w-0 max-mobile:[&_input]:text-lg max-mobile:[&_select]:min-w-0 max-mobile:[&_select]:text-lg [&_span]:text-sm [&_span]:font-semibold [&_span]:text-(--ink) [&>label]:text-sm [&>label]:font-semibold [&>label]:text-(--ink)'
            }
          >
            <label htmlFor="vault-password">Vault password</label>
            <div className={'password-wrap relative [&_input]:pr-12'}>
              <input
                id="vault-password"
                ref={passwordInput}
                type={showPassword ? 'text' : 'password'}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onKeyDown={onPasswordKey}
                minLength={exists || restore ? 1 : 12}
                maxLength={1024}
                required
                disabled={busy}
                placeholder={exists || restore ? 'Enter vault password' : 'At least 12 characters'}
              />
              <button
                className={
                  'password-toggle absolute right-0.75 top-0.75 grid place-items-center h-11 w-11 rounded-button text-(--sub) [&:hover]:bg-(--hover)'
                }
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={busy}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {!exists && !restore && (
            <Field label="Confirm password">
              <input
                ref={confirmInput}
                type="password"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onKeyDown={onPasswordKey}
                required
                minLength={12}
                maxLength={1024}
                disabled={busy}
              />
            </Field>
          )}
          {(formError || error) && (
            <div
              className={
                'error flex items-center gap-2.5 py-3 px-3.75 border border-solid [border-color:color-mix(in_srgb,_var(--negative)_35%,_transparent)] [background:color-mix(in_srgb,_var(--negative)_8%,_var(--surface))] text-(--negative) text-sm [&>span]:flex-1 [&>.icon-button]:w-7.5 [&>.icon-button]:h-7.5 [&>.icon-button]:text-[inherit] rounded-card-lg'
              }
              role="alert"
            >
              {formError || error}
            </div>
          )}
          <button
            className={
              "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
            }
            type="button"
            disabled={busy}
            onClick={() => void access()}
          >
            <LockKeyhole size={17} />
            {busy
              ? 'Please wait…'
              : exists
                ? 'Unlock vault'
                : restore
                  ? 'Restore vault'
                  : 'Create vault'}
          </button>
          {!exists && (
            <button
              className={
                'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
              }
              type="button"
              disabled={busy}
              onClick={() => {
                clearPasswords();
                setRestore(!restore);
                setFormError('');
                setBackup(null);
                setShowPassword(false);
              }}
            >
              {restore ? (
                'Create a new vault instead'
              ) : (
                <>
                  <FileUp size={16} /> Restore an encrypted backup
                </>
              )}
            </button>
          )}
          <p
            className={
              'footnote text-label-lg text-(--sub) flex items-start gap-1.75 leading-normal pt-3 pb-4.75 px-5'
            }
          >
            Moniq never saves your vault password. If your browser offers to save it, choose Never.
            Keep your password and encrypted backup somewhere safe; there is no password reset.
          </p>
        </div>
      </Panel>
    </div>
  );
}
