'use client';
import { Clock3, Layers3, Users } from 'lucide-react';
import { useWorkspace } from '../../features/workspace/workspace-context';
import { kindLabel, kinds, type Kind } from '../../lib/domain/model';
export function WorkspaceScopes() {
  const { asOf, state, member, bucket, setMember, setBucket, setSelected } = useWorkspace();
  return (
    <>
      <div className="scopebar">
        <div className="scopes">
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
        <span className="as-of">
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
