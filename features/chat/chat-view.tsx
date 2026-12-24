'use client';
import { useRef, useState } from 'react';
import { ArrowRight, Layers3, ShieldCheck, Sparkles } from 'lucide-react';
import { fmtMoney } from '../../lib/utils/formatting';
import { useWorkspace } from '../workspace/workspace-context';
import { ChatAgentWindow } from './chat-agent-window';
import { useChatAgent } from './chat-agent-context';
import { CompanionAvatar } from './companion-avatar';
import { chatMetrics } from './chat-replies';

export function ChatView() {
  const { holdings, privacy, mode } = useWorkspace();
  const { companion, dispatch } = useChatAgent();
  const [minimized, setMinimized] = useState(false);
  const reopen = useRef<HTMLButtonElement>(null);
  const metrics = chatMetrics(holdings);
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto bg-(--chat-paper)">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 items-center gap-12 px-10 py-8 max-laptop:gap-6 max-laptop:px-6 max-tablet:grid-cols-1 max-tablet:place-items-center max-tablet:px-4 max-tablet:py-5">
        <div className="max-w-sm max-tablet:hidden">
          <span className="mb-7 inline-flex items-center gap-2 rounded-full border border-solid border-(--border) bg-(--surface) px-3 py-1.5 text-xs text-(--sub)">
            <Sparkles size={13} className="text-(--positive)" />
            MEET YOUR MONEY COMPANION
          </span>
          <h1 className="font-serif text-5xl font-normal leading-tight tracking-tight text-(--ink)">
            Big picture.
            <br />
            <span className="text-(--positive)">Little companion.</span>
          </h1>
          <p className="mt-5 max-w-80 text-base leading-relaxed text-(--sub)">
            A friendly face for your finances. Explore your portfolio, untangle your returns, and
            find a little more clarity—one conversation at a time.
          </p>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'send', text: 'Give me a portfolio overview', plan: false });
              setMinimized(false);
            }}
            className="mt-8 w-full rounded-2xl border border-solid border-(--border) bg-(--surface) p-5 text-left transition-colors hover:bg-(--surface2)"
          >
            <span className="flex items-center gap-2 text-xs text-(--sub)">
              <Layers3 size={15} />
              {mode === 'sample' ? 'YOUR SAMPLE PORTFOLIO' : 'YOUR PORTFOLIO'}
            </span>
            <span className="mt-3 block text-display-lg font-semibold tracking-tight">
              {fmtMoney(metrics.value, privacy)}
            </span>
            <span className="mt-3 flex items-center justify-between gap-2 text-sm text-(--sub)">
              <span>{holdings.length} holdings · Latest saved prices</span>
              <ArrowRight size={16} />
            </span>
          </button>
          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-(--muted)">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            <span>
              Your portfolio stays on your device.
              <br />
              No bank credentials. No money movement.
            </span>
          </p>
        </div>
        <div className="w-full max-w-agent justify-self-end max-tablet:justify-self-center">
          {minimized ? (
            <div className="flex h-agent-height max-h-agent-room flex-col items-center justify-center gap-5 rounded-4xl border border-dashed border-(--border) bg-(--surface)">
              <CompanionAvatar id={companion} className="size-28" />
              <p className="text-sm text-(--sub)">Right here when you need a little clarity.</p>
              <button
                ref={reopen}
                type="button"
                className="rounded-full bg-(--agent-accent) px-5 py-3 text-sm font-semibold text-(--agent-accent-ink)"
                onClick={() => setMinimized(false)}
              >
                Reopen Moniq
              </button>
            </div>
          ) : (
            <ChatAgentWindow
              onDismiss={() => {
                setMinimized(true);
                requestAnimationFrame(() => reopen.current?.focus());
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
