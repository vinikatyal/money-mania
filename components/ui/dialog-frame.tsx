'use client';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
export function DialogFrame({
  title,
  description,
  close,
  children,
  drawer = false,
}: {
  title: string;
  description: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === ref.current)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handler);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prev;
      before?.focus();
    };
  }, [close]);
  return (
    <div
      className={
        'overlay fixed top-0 right-0 bottom-0 left-0 z-50 [background:#0b142b80] backdrop-blur-overlay flex ' +
        (drawer ? 'drawer-overlay justify-end' : 'modal-overlay justify-center items-center p-4')
      }
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={
          drawer
            ? 'drawer bg-(--surface) border border-solid border-(--border) shadow-dialog [outline:none] flex flex-col w-[min(490px,_100%)] h-full overflow-auto animate-[drawer-enter_0.2s_ease-out] rounded-tl-dialog rounded-tr-none rounded-br-none rounded-bl-dialog'
            : 'modal bg-(--surface) border border-solid border-(--border) shadow-dialog [outline:none] flex flex-col w-[min(590px,_100%)] max-h-[calc(100dvh_-_32px)] overflow-auto animate-[modal-enter_0.2s_ease-out] rounded-dialog'
        }
      >
        <div
          className={
            'dialog-header flex items-start justify-between gap-4 pt-panel pb-5 px-6.25 border-b [border-bottom-style:solid] border-b-(--border) sticky top-0 bg-(--surface) z-1 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:leading-compact [&_p]:text-sm [&_p]:mt-1.25 [&_p]:text-(--sub) max-mobile:p-4.25 [&_h2]:tracking-dialog'
          }
        >
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
          <button
            className={
              'icon-button inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap w-10 h-10 p-0 text-(--sub) bg-transparent [&:hover:not(:disabled)]:bg-(--hover) [&:hover:not(:disabled)]:text-(--ink) [&.pressed]:bg-(--hover) [&.pressed]:text-(--ink) rounded-circle min-w-10.5 min-h-10.5'
            }
            onClick={close}
            aria-label="Close dialog"
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
