'use client';
import { Clock3, Layers3, Users } from 'lucide-react';
import { useWorkspace } from '../../features/workspace/workspace-context';
import { kindLabel, kinds, type Kind } from '../../lib/domain/model';
export function WorkspaceScopes() {
  const { asOf, state, member, bucket, setMember, setBucket, setSelected } = useWorkspace();
  return (
    <>
      <div
        className={
          'scopebar flex justify-between gap-3 items-center p-0 bg-transparent max-mobile:items-start max-mobile:flex-col max-mobile:gap-2.5 flex-wrap'
        }
      >
        <div
          className={
            'scopes flex gap-3 items-center [&_label]:flex [&_label]:items-center [&_label]:gap-2 [&_label]:bg-(--surface) [&_label]:border [&_label]:border-solid [&_label]:border-(--border) [&_label_span]:flex [&_label_span]:items-center [&_label_span]:gap-1.5 [&_label_span]:text-(--sub) [&_label_span]:text-xs [&_label_span]:whitespace-nowrap [&_label_span]:font-medium [&_select]:font-semibold [&_select]:border-0 [&_select]:border-none [&_select]:border-current [&_select]:bg-(--surface) [&_select]:h-8.25 [&_select]:py-0 [&_select]:px-0.75 [&_select]:min-w-28.75 max-mobile:gap-2 max-mobile:[&_label]:items-start max-mobile:[&_label]:flex-col max-mobile:[&_label]:flex-1 max-mobile:[&_label]:min-w-0 max-mobile:[&_label]:gap-0.75 max-mobile:[&_label_span]:text-label-lg max-mobile:[&_select]:min-w-0 max-mobile:[&_select]:w-full max-mobile:[&_select]:h-8.5 max-mobile:[&_select]:px-0 [&_label]:rounded-card-lg [&_label]:py-1.25 [&_label]:pr-2.5 [&_label]:pl-3.25 [&_select]:text-sm max-mobile:w-full max-mobile:[&_label]:py-2 max-mobile:[&_label]:pl-2.5'
          }
        >
          <label>
            <span>
              <Users size={15} /> Family
            </span>
            <select
              aria-label="Family scope"
              value={member}
              onChange={(e) => {
                setMember(e.target.value);
                setSelected(null);
              }}
            >
              <option value="all">All family members</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <Layers3 size={15} /> Asset class
            </span>
            <select
              aria-label="Asset class"
              value={bucket}
              onChange={(e) => {
                setBucket(e.target.value as Kind | 'all');
                setSelected(null);
              }}
            >
              <option value="all">All assets</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {kindLabel[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className={'as-of text-(--sub) flex items-center gap-1.75 whitespace-nowrap text-xs'}>
          <Clock3 size={15} /> As of{' '}
          {asOf
            ? new Date(asOf + 'T00:00:00Z').toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                timeZone: 'UTC',
              })
            : '—'}
        </span>
      </div>
    </>
  );
}
