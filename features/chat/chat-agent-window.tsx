'use client';
import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  History,
  Minus,
  Paperclip,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useWorkspace } from '../workspace/workspace-context';
import { useChatAgent } from './chat-agent-context';
import { companions, CompanionAvatar } from './companion-avatar';
import { PortfolioAnswer } from './portfolio-answer';
import { suggestions } from './chat-suggestions';

const iconButton =
  'grid size-9 shrink-0 place-items-center rounded-xl text-(--sub) transition-colors hover:bg-(--surface2) hover:text-(--ink)';

export function ChatAgentWindow({
  onDismiss,
  autoFocus = false,
}: {
  onDismiss: () => void;
  autoFocus?: boolean;
}) {
  const { state, dispatch, companion, chooseCompanion, setImportOpen, importOpen } = useChatAgent();
  const { privacy, mode, loading, busy } = useWorkspace();
  const [popover, setPopover] = useState<'companions' | 'history' | null>(null);
  const [plan, setPlan] = useState(false);
  const header = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const id = useId();
  const active = state.conversations.find((item) => item.id === state.activeId)!;
  const selected = companions.find((item) => item.id === companion)!;
  const history = state.conversations.filter((item) => item.messages.length);

  useEffect(() => {
    if (autoFocus) composer.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    if (!popover) return;
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setPopover(null);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [popover]);
  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight, behavior: 'instant' });
  }, [active.id, active.messages.length]);

  function send(question = state.draft) {
    if (!question.trim() || loading || busy) return;
    dispatch({ type: 'send', text: question, plan });
    setPopover(null);
    composer.current?.focus();
  }
  function newChat() {
    dispatch({ type: 'new' });
    setPopover(null);
    composer.current?.focus();
  }
  function dismiss() {
    setPopover(null);
    onDismiss();
  }

  return (
    <section
      aria-label="Moniq chat agent"
      className="relative flex h-agent-height max-h-agent-room min-h-0 w-full flex-col rounded-4xl border border-solid border-(--border) bg-(--surface) text-(--ink) shadow-agent max-mobile:rounded-3xl"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || importOpen) return;
        event.stopPropagation();
        if (popover) {
          const button = document.getElementById(`${id}-${popover}-button`);
          setPopover(null);
          button?.focus();
        } else dismiss();
      }}
    >
      <div ref={header} className="relative z-10 shrink-0">
        <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5 max-mobile:px-4">
          <button
            id={`${id}-companions-button`}
            type="button"
            className="flex min-h-10 items-center gap-2 rounded-lg px-1 text-(--ink)"
            aria-label={`Choose companion. Current companion: ${selected.name}`}
            aria-expanded={popover === 'companions'}
            aria-controls={`${id}-companions`}
            onClick={() => setPopover(popover === 'companions' ? null : 'companions')}
          >
            <span className="font-serif text-title font-normal tracking-tight">Moniq</span>
            <ChevronDown size={16} className={popover === 'companions' ? 'rotate-180' : ''} />
          </button>
          <div className="flex items-center gap-1">
            <button
              id={`${id}-history-button`}
              type="button"
              className={iconButton}
              aria-label="Conversation history"
              title="Conversation history"
              aria-expanded={popover === 'history'}
              aria-controls={`${id}-history`}
              onClick={() => setPopover(popover === 'history' ? null : 'history')}
            >
              <History size={19} />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label="New conversation"
              title="New conversation"
              onClick={newChat}
            >
              <Plus size={21} />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label="Minimize Moniq"
              title="Minimize"
              onClick={dismiss}
            >
              <Minus size={20} />
            </button>
            <button
              type="button"
              className={iconButton}
              aria-label="Close Moniq"
              title="Close"
              onClick={dismiss}
            >
              <X size={19} />
            </button>
          </div>
        </div>
        {popover === 'companions' && (
          <div
            id={`${id}-companions`}
            role="region"
            aria-label="Choose your companion"
            className="absolute inset-x-3 top-full rounded-3xl border border-solid border-(--border) bg-(--surface) p-3 shadow-agent-picker"
          >
            <div className="flex items-center justify-between px-2 pb-2 pt-1">
              <p className="text-xs text-(--muted)">A little company for your money.</p>
              <button
                type="button"
                className={iconButton}
                aria-label="Close companion picker"
                onClick={() => setPopover(null)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {companions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Choose ${item.name} companion`}
                  aria-pressed={companion === item.id}
                  className={`relative flex min-h-29 flex-col items-center justify-center gap-2 rounded-2xl border border-solid p-3 transition-colors ${companion === item.id ? 'border-(--agent-accent) bg-(--agent-accent-soft) text-(--ink)' : 'border-transparent text-(--sub) hover:bg-(--surface2)'}`}
                  onClick={() => {
                    chooseCompanion(item.id);
                    setPopover(null);
                  }}
                >
                  <CompanionAvatar id={item.id} className="size-16" />
                  <span className="text-sm">{item.name}</span>
                  {companion === item.id && (
                    <Check size={12} className="absolute right-2 top-2 text-(--agent-accent-ink)" />
                  )}
                </button>
              ))}
            </div>
            <p className="px-2 pb-1 pt-3 text-center text-caption text-(--muted)">
              Same Moniq. Your kind of company.
            </p>
          </div>
        )}
        {popover === 'history' && (
          <div
            id={`${id}-history`}
            role="region"
            aria-label="Session conversations"
            className="absolute inset-x-3 top-full rounded-3xl border border-solid border-(--border) bg-(--surface) p-4 shadow-agent-picker"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Your conversations</h2>
              <span className="text-caption text-(--muted)">This session</span>
            </div>
            {history.length ? (
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {history.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left text-sm hover:bg-(--surface2) ${item.id === state.activeId ? 'bg-(--surface2)' : ''}`}
                    onClick={() => {
                      dispatch({ type: 'select', id: item.id });
                      setPopover(null);
                    }}
                  >
                    <span className="min-w-0 truncate">
                      {privacy ? 'Private conversation' : item.messages[0].question}
                    </span>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-(--muted)">
                Your first conversation starts here.
              </p>
            )}
            <p className="mt-3 border-t border-solid border-(--border-light) pt-3 text-caption leading-normal text-(--muted)">
              Kept in memory for this session. Cleared when you change portfolio scope, lock your
              vault, or refresh.
            </p>
          </div>
        )}
      </div>

      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 max-mobile:px-4"
      >
        {active.messages.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center py-5 text-center">
            <div className="relative mb-5 flex size-28 items-center justify-center rounded-full bg-(--surface2)">
              <CompanionAvatar id={companion} className="size-23 motion-safe:animate-agent-float" />
              <span className="absolute bottom-1 right-2 size-3 rounded-full border-2 border-solid border-(--surface) bg-(--positive)" />
            </div>
            <h2 className="font-serif text-3xl font-normal tracking-tight">A little clarity?</h2>
            <p className="mt-2 max-w-64 text-sm leading-relaxed text-(--sub)">
              Your portfolio has a story.
              <br />
              Let’s make sense of it together.
            </p>
            <div className="mt-6 flex w-full flex-col items-center gap-2">
              {suggestions.map((item) => (
                <button
                  key={item.topic}
                  type="button"
                  disabled={loading || busy}
                  onClick={() => send(item.text)}
                  className="flex max-w-full items-center gap-2 rounded-full border border-solid border-(--border) bg-(--surface) px-4 py-2 text-xs text-(--sub) transition-colors hover:border-(--muted) hover:bg-(--surface2)"
                >
                  <item.icon size={14} />
                  <span>{item.label}</span>
                  <ChevronRight size={12} className="text-(--muted)" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            role="log"
            aria-label="Conversation"
            aria-live="polite"
            aria-relevant="additions"
            className="space-y-6 py-4"
          >
            {active.messages.map((message) => (
              <article key={message.id} className="space-y-4">
                <div className="ml-auto w-fit max-w-72 whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-(--agent-accent-soft) px-4 py-3 text-sm text-(--ink)">
                  {privacy ? 'Private question' : message.question}
                </div>
                <div className="flex items-center gap-2">
                  <CompanionAvatar id={companion} className="size-8" />
                  <span className="text-sm font-semibold">Moniq</span>
                  <span className="text-caption text-(--muted)">
                    {message.plan ? 'Review plan' : 'Portfolio companion'}
                  </span>
                </div>
                <div className="text-sm leading-relaxed [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:leading-snug [&_p]:my-3 [&_p]:text-(--sub)">
                  <PortfolioAnswer
                    topic={message.topic}
                    plan={message.plan}
                    onImport={() => setImportOpen(true)}
                    onAsk={send}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pb-4 pt-1">
        <form
          className="rounded-3xl border border-solid border-(--border) bg-(--surface2) p-4 transition-shadow focus-within:border-(--muted) focus-within:shadow-sm"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <textarea
            ref={composer}
            rows={2}
            maxLength={2000}
            aria-label="Message Moniq"
            placeholder={plan ? 'Let’s plan a portfolio review…' : 'Ask me about your money…'}
            value={state.draft}
            onChange={(event) => dispatch({ type: 'draft', text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
            className="block min-h-18 w-full resize-none border-0 bg-transparent p-0 text-base leading-relaxed text-(--ink) outline-none placeholder:text-(--muted) focus-visible:outline-none max-mobile:text-lg"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={iconButton}
                title="Add a statement"
                aria-label="Attach a statement"
                disabled={busy || loading}
                onClick={() => setImportOpen(true)}
              >
                <Paperclip size={19} />
              </button>
              <button
                type="button"
                aria-pressed={plan}
                title="Include a step-by-step portfolio review"
                className={`flex min-h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs transition-colors ${plan ? 'bg-(--agent-accent-soft) text-(--agent-accent-ink)' : 'text-(--sub) hover:bg-(--surface)'}`}
                onClick={() => setPlan(!plan)}
              >
                <ClipboardList size={16} />
                Plan
              </button>
            </div>
            <button
              type="submit"
              className="grid size-11 place-items-center rounded-full bg-(--agent-accent) text-(--agent-accent-ink) transition-opacity hover:opacity-85 disabled:opacity-40"
              aria-label="Send message"
              disabled={!state.draft.trim() || busy || loading}
            >
              <ArrowUp size={21} />
            </button>
          </div>
        </form>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-caption text-(--muted)">
          <ShieldCheck size={12} />
          <span>
            {mode === 'sample' ? 'Sample portfolio' : 'On-device portfolio'} · Guided answers
          </span>
        </div>
        <p className="mt-1 text-center text-caption text-(--muted)">
          <span aria-hidden="true">↵</span> to send · <span aria-hidden="true">⇧↵</span> for a new
          line
        </p>
      </div>
    </section>
  );
}
