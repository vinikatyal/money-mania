'use client';
import { useRef } from 'react';
import { MessageCircle } from 'lucide-react';
import { useWorkspace } from '../workspace/workspace-context';
import { useChatAgent } from './chat-agent-context';
import { ChatAgentWindow } from './chat-agent-window';
import { CompanionAvatar } from './companion-avatar';

export function ChatAgentLauncher() {
  const { page, vaultLocked } = useWorkspace();
  const { open, setOpen, companion } = useChatAgent();
  const launcher = useRef<HTMLButtonElement>(null);
  if (page === 'chat' || vaultLocked) return null;
  function dismiss() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  }
  return (
    <div className="fixed bottom-4 right-5 z-40 max-mobile:bottom-3 max-mobile:right-3">
      {open && (
        <div
          id="moniq-agent-window"
          className="absolute bottom-24 right-0 w-agent max-w-agent-viewport"
        >
          <ChatAgentWindow onDismiss={dismiss} autoFocus />
        </div>
      )}
      <button
        ref={launcher}
        type="button"
        className="group flex items-center gap-2 rounded-2xl p-1"
        aria-label={open ? 'Minimize Moniq' : 'Open Moniq chat'}
        aria-expanded={open}
        aria-controls={open ? 'moniq-agent-window' : undefined}
        onClick={() => (open ? dismiss() : setOpen(true))}
      >
        {!open && (
          <span className="flex items-center gap-1.5 rounded-full border border-solid border-(--border) bg-(--surface) px-3 py-2 text-xs text-(--sub) shadow-sm">
            <MessageCircle size={13} />
            Ask Moniq
          </span>
        )}
        <CompanionAvatar
          id={companion}
          className="size-20 drop-shadow-sm transition-transform group-hover:-translate-y-1 motion-reduce:transform-none"
        />
      </button>
    </div>
  );
}
