'use client';
import { Download, Search } from 'lucide-react';
import { EventTable, Panel } from '../../components/ui/index';
import { useWorkspace } from '../workspace/workspace-context';
import { exportLedger } from './export-ledger';
export function TransactionsView() {
  const { state, privacy, search, readOnly, scoped, name, filteredEvents, request, setSearch } =
    useWorkspace();
  return (
    <Panel
      title="Transaction history"
      description={`${filteredEvents.length} of ${scoped.length} recorded transactions`}
      action={
        <button className="secondary" onClick={() => exportLedger(state, filteredEvents)}>
          <Download size={16} /> Export CSV
        </button>
      }
    >
      <div className="table-toolbar transaction-toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Search transactions"
            placeholder="Search transactions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <EventTable
        entries={filteredEvents}
        privacy={privacy}
        name={name}
        reverse={
          readOnly
            ? undefined
            : (id) => {
                if (
                  confirm(
                    'Reverse this transaction? The original entry will remain in the audit ledger.',
                  )
                )
                  request({ action: 'reverse', id }, 'Transaction reversed').catch(() => {});
              }
        }
      />
    </Panel>
  );
}
