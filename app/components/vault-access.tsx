'use client';
import { useState } from 'react';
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
        <form
          key={restore ? 'restore' : 'vault'}
          onSubmit={async (e) => {
            e.preventDefault();
            setFormError('');
            const data = new FormData(e.currentTarget),
              password = String(data.get('password') || '');
            if (!exists && !restore && password !== data.get('confirm')) {
              setFormError('Passwords do not match.');
              return;
            }
            if (restore && !backup) {
              setFormError('Select an encrypted MoneyMania backup.');
              return;
            }
            await onAccess(password, restore ? backup || undefined : undefined);
          }}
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
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={exists || restore ? 'current-password' : 'new-password'}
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
                name="confirm"
                type="password"
                autoComplete="new-password"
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
          <button className="primary" type="submit" disabled={busy}>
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
            Keep your password and an encrypted backup somewhere safe. There is no password reset,
            and clearing browser data can remove your vault.
          </p>
        </form>
      </Panel>
    </div>
  );
}
