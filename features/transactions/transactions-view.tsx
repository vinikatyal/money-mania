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
        <button
          className={
            'secondary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--surface) border border-solid border-(--border) [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:border-(--muted) min-h-11 rounded-pill-sm shadow-none py-2.5 px-4'
          }
          onClick={() => exportLedger(state, filteredEvents)}
        >
          <Download size={16} /> Export CSV
        </button>
      }
    >
      <div
        className={
          'table-toolbar transaction-toolbar flex justify-end items-center gap-3.5 pt-0 pb-4 px-5 max-mobile:flex-col max-mobile:items-stretch max-mobile:pb-3 max-mobile:px-3.25 max-mobile:gap-2.25 max-mobile:[&_.search-field]:w-full'
        }
      >
        <div
          className={
            'search-field flex items-center gap-2 border border-solid border-(--border) py-0 px-3 text-(--sub) bg-(--surface) [&_input]:border-0 [&_input]:border-none [&_input]:border-current [&_input]:p-0 [&_input]:h-10 [&_input]:w-55 [&_input]:[outline:none] [&_input]:bg-transparent [&:focus-within]:[outline:2px_solid_var(--focus)] [&:focus-within]:[outline-offset:1px] [&_input:focus-visible]:[outline:none] max-mobile:[&_input]:w-full rounded-xl'
          }
        >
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
