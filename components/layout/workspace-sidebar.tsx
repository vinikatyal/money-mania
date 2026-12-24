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
      <aside
        id="workspace-sidebar"
        className={
          "sidebar w-(--sidebar-width) fixed top-0 right-auto bottom-0 left-0 bg-(--sidebar) border-r [border-right-style:solid] border-r-(--sidebar-border) flex flex-col z-30 text-(--sidebar-ink) [&_.icon-button]:text-(--sidebar-sub) [&_.icon-button:hover]:[background:#173b3210] [&_.icon-button:hover]:text-(--sidebar-ink) max-nav:[transform:translateX(-100%)] max-nav:[transition:transform_0.22s] max-nav:shadow-navigation max-nav:[&.sidebar-open]:[transform:translateX(0)] [:root[data-theme='dark']_&_.nav-item:hover:not(.active)]:[background:#ffffff12] [:root[data-theme='dark']_&_.icon-button:hover]:[background:#ffffff12] pt-6.25 pb-4 px-3.5 overflow-hidden [&_nav]:flex-1 [&_nav]:min-h-0 [&_nav]:overflow-y-auto [&_nav]:[scrollbar-width:thin] [&_nav]:p-0.5 max-nav:[&_.brand]:gap-1.75 max-nav:[&_.brand-name]:text-heading max-nav:[&_.close-nav]:shrink-0 max-nav:[&_.close-nav]:w-7 [@media(min-width:_1021px)_and_(max-height:_780px)]:pt-5 [@media(min-width:_1021px)_and_(max-height:_780px)]:pb-3 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.brand]:pb-4.75 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-group]:mb-2.5 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-group:last-child]:mb-0 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-caption]:pb-1 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-item]:min-h-9.5 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-item]:py-1.75 [@media(min-width:_1021px)_and_(max-height:_780px)]:[&_.nav-item]:my-0.25 max-nav:[&:not(.sidebar-open)]:invisible max-nav:[&_.nav-item]:min-h-11 " +
          (navOpen ? 'sidebar-open' : '')
        }
      >
        <div
          className={
            'brand flex items-center [&_small]:text-(--sidebar-sub) [&_small]:whitespace-nowrap pt-0 pb-6.25 px-1.25 shrink-0 gap-2.5 [&_small]:text-label [&_small]:mt-0.75'
          }
        >
          <div
            className={
              'brandmark grid place-items-center shadow-none w-10 h-10 text-[#bdf1df] bg-transparent rounded-none shrink-0 [&_svg]:w-full [&_svg]:h-full'
            }
          >
            <BrandMark />
          </div>
          <div>
            <span
              className={
                'brand-name leading-vault block text-(--ink) [&_span]:text-[#10b981] text-3xl font-extrabold tracking-brand [&_.brand-i]:text-[inherit] [&_.brand-i]:relative'
              }
            >
              Mon
              <span
                className={
                  "brand-i [&::before]:[content:''] [&::before]:absolute [&::before]:w-[0.19em] [&::before]:h-[0.19em] [&::before]:bg-(--moniq-emerald) [&::before]:rounded-circle [&::before]:top-[0.13em] [&::before]:left-[50%] [&::before]:[transform:translateX(-50%)]"
                }
              >
                i
              </span>
              q
            </span>
            <small>Know your money</small>
          </div>
          <button
            className={
              'icon-button close-nav hidden items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) max-nav:inline-flex max-nav:ml-auto max-nav:w-8 max-nav:h-8 rounded-circle min-w-10.5 min-h-10.5'
            }
            aria-label="Close menu"
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((group) => (
            <div className={'nav-group mb-4 [&:last-child]:mb-0'} key={group.section}>
              <div
                className={
                  'nav-caption font-semibold text-(--sidebar-sub) text-caption tracking-nav [text-transform:uppercase] pt-0 pb-1.25 px-2.75'
                }
              >
                {group.section}
              </div>
              {group.items.map((id) => {
                const item = pages[id];
                return (
                  <Link
                    href={pageHref(id)}
                    onClick={() => setNavOpen(false)}
                    key={id}
                    className={
                      "nav-item no-underline flex items-center text-left w-full text-(--sidebar-sub) font-medium relative [&>span:nth-child(2)]:flex-1 [&.active]:bg-(--sidebar-active) [&.active]:text-(--sidebar-ink) [&.active]:font-semibold [&:hover:not(.active)]:[background:#173b3210] [&:hover:not(.active)]:text-(--sidebar-ink) [&.active::before]:[content:''] [&.active::before]:h-5.75 [&.active::before]:w-0.75 [&.active::before]:rounded-tl-none [&.active::before]:rounded-tr-xs [&.active::before]:rounded-br-xs [&.active::before]:rounded-bl-none [&.active::before]:[background:#9ed6a0] [&.active::before]:absolute [&.active::before]:-left-4 max-laptop:[&.active::before]:-left-3.25 [:root[data-theme='dark']_&.active::before]:[background:#a0ddb1] min-h-10.5 rounded-button gap-2.25 py-2.25 px-2.5 my-0.5 mx-0 text-sm leading-compact [&>svg]:shrink-0 [&>span:nth-child(2)]:min-w-0 [&.active::before]:hidden [&.active_svg]:text-(--positive) [&:hover]:bg-(--hover) " +
                      (page === id ? 'active' : '')
                    }
                    aria-current={page === id ? 'page' : undefined}
                  >
                    <item.icon size={18} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {id === 'health' && allQuality > 0 && (
                      <span
                        className={
                          'nav-count [background:#f5e8c6] text-[#755819] text-label rounded-md min-w-5.5 text-center py-0.5 px-1.25 shrink-0'
                        }
                        aria-label={`${allQuality} issues`}
                      >
                        {allQuality}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div
          className={
            'sidebar-bottom shrink-0 mt-3 [@media(min-width:_1021px)_and_(max-height:_780px)]:mt-2'
          }
        >
          <div
            className={
              'db-status flex items-center gap-2.75 min-h-16 border border-solid border-(--sidebar-border) [&_div]:flex-1 [&_b]:text-xs [&_b]:text-(--sidebar-ink) [&_small]:text-caption [&_small]:text-(--sidebar-sub) rounded-2xl bg-(--surface2) py-3.25 px-3 [&>svg]:text-(--positive)'
            }
          >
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
            <span
              className={
                'green-dot inline-block w-2 h-2 rounded-circle shrink-0 [background:#18b786]'
              }
            />
          </div>
          <div
            className={
              'version flex justify-between text-(--sidebar-sub) text-caption mt-3.75 mb-0 mx-1'
            }
          >
            Moniq <span>v0.1.0</span>
          </div>
        </div>
      </aside>
    </>
  );
}
