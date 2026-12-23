'use client';
import { LockKeyhole, X } from 'lucide-react';
import Link from 'next/link';
import { navigation, pageHref, pages } from '../../features/workspace/navigation';
import { useWorkspace } from '../../features/workspace/workspace-context';
import { BrandMark } from '../brand/brand-mark';
export function WorkspaceSidebar() {
  const { mode, page, navOpen, vaultKey, allQuality, setNavOpen } = useWorkspace();
  return (
    <>
      <aside id="workspace-sidebar" className={'sidebar ' + (navOpen ? 'sidebar-open' : '')}>
        <div className="brand">
          <div className="brandmark">
            <BrandMark />
          </div>
          <div>
            <span className="brand-name">
              Mon<span className="brand-i">i</span>q
            </span>
            <small>Know your money</small>
          </div>
          <button
            className="icon-button close-nav"
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-caption">{group.section}</div>
              {group.items.map((id) => {
                const item = pages[id];
                return (
                  <Link
                    href={pageHref(id)}
                    onClick={() => setNavOpen(false)}
                    key={id}
                    className={'nav-item ' + (page === id ? 'active' : '')}
                    aria-current={page === id ? 'page' : undefined}
                  >
                    <item.icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {id === 'health' && allQuality > 0 && (
                      <span className="nav-count" aria-label={`${allQuality} issues`}>
                        {allQuality}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="db-status">
            <LockKeyhole size={19} className="db-lock" />
            <div>
              <b>{mode === 'real' ? 'Private vault' : 'Local storage'}</b>
              <small>
                {mode === 'real'
                  ? vaultKey
                    ? 'Encrypted · unlocked'
                    : 'Encrypted · locked'
                  : 'Sample · on this device'}
              </small>
            </div>
            <span className="green-dot" />
          </div>
          <div className="version">
            Moniq <span>v0.1.0</span>
          </div>
        </div>
      </aside>
    </>
  );
}
