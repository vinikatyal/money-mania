'use client';
import Link from 'next/link';
import { Panel, Empty } from '../../components/ui/index';
import { financeAlerts } from '../../lib/domain/finance';
import { today } from '../../lib/domain/model';
import { useWorkspace } from '../workspace/workspace-context';
import { button, useFinanceAction } from './shared';
export function AlertsView() {
  const { state, holdings, asOf, readOnly, busy, privacy } = useWorkspace();
  const { run, error } = useFinanceAction();
  const alerts = financeAlerts(state, holdings, asOf ?? today());
  const dismissed = new Set(state.finance?.dismissed ?? []);
  const active = alerts.filter((a) => !dismissed.has(a.id));
  return (
    <Panel
      title="Alerts"
      description="FD maturities within 30 days, missing or stale prices, old fund disclosures, and corporate actions awaiting review. Checked when this workspace is viewed; no background or phone notifications."
      action={
        <button
          className={button}
          disabled={readOnly || busy || !dismissed.size}
          onClick={() => void run({ action: 'restoreAlerts' }, 'Dismissed alerts restored')}
        >
          Restore dismissed
        </button>
      }
    >
      {error}
      {active.map((a) => (
        <article
          key={a.id}
          className="border-t border-(--border) py-4 flex flex-wrap justify-between items-center gap-4"
        >
          <div className="min-w-0">
            <h3 className="font-semibold">{a.title}</h3>
            <p className="text-sm text-(--sub) mt-1">
              {privacy ? 'Details hidden in privacy mode' : a.detail}
            </p>
          </div>
          <div className="flex gap-2">
            <Link className={button} href={a.href}>
              Review
            </Link>
            <button
              className={button}
              disabled={readOnly || busy}
              onClick={() => void run({ action: 'dismissAlert', id: a.id }, 'Alert dismissed')}
            >
              Dismiss
            </button>
          </div>
        </article>
      ))}
      {!active.length && <Empty text="No active alerts in this selection." />}
      <p className="text-xs text-(--sub) mt-4">
        Dismissals apply to the specific price date, maturity date or review item. A new date
        creates a new alert; use Restore dismissed to see earlier reminders again.
      </p>
    </Panel>
  );
}
