'use client';
import { useRef, useState, type KeyboardEvent } from 'react';
import { LockKeyhole, ShieldCheck, FileUp, Eye, EyeOff } from 'lucide-react';
import { Panel, Field } from './ui';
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
      setFormError('Select an encrypted MoneyMania backup.');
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
    <div className="vault-access">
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
        <div className="vault-shield">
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
          <div className="field">
            <label htmlFor="vault-password">Vault password</label>
            <div className="password-wrap">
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
                className="password-toggle"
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
            <div className="error" role="alert">
              {formError || error}
            </div>
          )}
          <button className="primary" type="button" disabled={busy} onClick={() => void access()}>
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
              className="secondary"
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
          <p className="footnote">
            MoneyMania never saves your vault password. If your browser offers to save it, choose
            Never. Keep your password and encrypted backup somewhere safe; there is no password
            reset.
          </p>
        </div>
      </Panel>
    </div>
  );
}
