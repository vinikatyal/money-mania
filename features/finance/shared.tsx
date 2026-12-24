'use client';
import { useState, type ReactNode } from 'react';
import { useWorkspace } from '../workspace/workspace-context';
export const button =
  'inline-flex items-center justify-center rounded-pill-sm border border-(--border) bg-(--surface) px-4 py-2.5 text-sm font-semibold min-h-11 hover:bg-(--hover) disabled:opacity-50';
export const primary = button + ' bg-(--brand)! text-white';
export const grid = 'grid grid-cols-2 gap-4 max-mobile:grid-cols-1';
export function useFinanceAction() {
  const { request } = useWorkspace();
  const [error, setError] = useState('');
  async function run(body: Record<string, unknown>, message: string, done?: () => void) {
    setError('');
    try {
      await request(body, message);
      done?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return {
    run,
    error: error ? (
      <p role="alert" className="text-(--negative) py-3">
        {error}
      </p>
    ) : null,
  };
}
export function Rows({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
