'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ChartPie,
  Check,
  ChevronRight,
  FileText,
  FileUp,
  Layers3,
  LockKeyhole,
  MessageSquarePlus,
  Paperclip,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { BrandMark } from '../../components/brand/brand-mark';
import { DialogFrame } from '../../components/ui/dialog-frame';
import { fmtMoney, palette } from '../../lib/utils/formatting';
import { kindLabel, kinds } from '../../lib/domain/model';
import { Imports } from '../imports/import-statements';
import { useWorkspace } from '../workspace/workspace-context';
import { chatMetrics, chatTopic, type ChatTopic } from './chat-replies';
import './chat.css';

type Message = { id: number; question: string; topic: ChatTopic };
const suggestions = [
  {
    icon: Layers3,
    text: 'Give me a portfolio overview',
    label: 'See the big picture',
    detail: 'Your investments, in one place',
    topic: 'overview',
  },
  {
    icon: TrendingUp,
    text: 'Explain my unrealized P&L',
    label: 'Understand my returns',
    detail: 'Go beyond the headline number',
    topic: 'pnl',
  },
  {
    icon: ChartPie,
    text: 'How are my investments allocated?',
    label: 'Explore my allocation',
    detail: 'See where your money lives',
    topic: 'allocation',
  },
] as const;

export function ChatView() {
  const {
    holdings,
    state,
    privacy,
    mode,
    readOnly,
    busy,
    loading,
    request,
    setForm,
    switchMode,
    asOf,
    stale,
    member,
    bucket,
  } = useWorkspace();
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const nextMessageId = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const metrics = chatMetrics(holdings);
  const allocations = kinds
    .map((kind, i) => ({
      kind,
      color: palette[i],
      value: holdings
        .filter((h) => h.kind === kind)
        .reduce((total, h) => total + (h.value ?? 0), 0),
    }))
    .filter((a) => a.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = allocations.reduce((sum, a) => sum + a.value, 0);
  const activeBatches = state.batches.filter((b) => !b.undone);
  useEffect(() => {
    if (messages.length)
      end.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'end',
      });
  }, [messages]);
  useEffect(() => {
    setMessages([]);
    setDraft('');
  }, [mode, member, bucket]);
  function send(question = draft) {
    const text = question.trim();
    if (!text) return;
    const message = { id: ++nextMessageId.current, question: text, topic: chatTopic(text) };
    setMessages((previous) => [...previous, message]);
    setDraft('');
  }
  function upload() {
    setImportOpen(true);
  }
  function allocationChart() {
    return (
      <div className="chat-allocation">
        <div className="chat-allocation-track" aria-label="Allocation by recorded value">
          {allocations.map((a) => (
            <span
              key={a.kind}
              style={{ width: `${(a.value / total) * 100}%`, background: a.color }}
            />
          ))}
        </div>
        {allocations.slice(0, 5).map((a) => (
          <div className="chat-allocation-row" key={a.kind}>
            <span>
              <i style={{ background: a.color }} />
              {kindLabel[a.kind]}
            </span>
            <b>{privacy ? '••%' : `${Math.round((a.value / total) * 100)}%`}</b>
          </div>
        ))}
        {!allocations.length && (
          <p className="chat-muted">Add a statement with prices to see your allocation.</p>
        )}
      </div>
    );
  }
  function answer(topic: ChatTopic) {
    if (topic === 'import')
      return (
        <>
          <h3>Start with a statement. I’ll help with the rest.</h3>
          <p>
            Add a supported CAS PDF, broker tradebook, or depository statement. You’ll review the
            extracted records before anything is saved.
          </p>
          <button className="chat-action" onClick={upload}>
            <FileUp size={16} /> Add a statement <ArrowRight size={15} />
          </button>
        </>
      );
    if (topic === 'help')
      return (
        <>
          <h3>Let’s start with your portfolio.</h3>
          <p>
            This guided preview can explain your holdings, allocation, unrealized P&amp;L, and
            missing data. Open-ended AI answers are not connected yet.
          </p>
          <div className="chat-followups">
            {suggestions.map((s) => (
              <button key={s.topic} onClick={() => send(s.text)}>
                {s.label}
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </>
      );
    if (!holdings.length)
      return (
        <>
          <h3>Your money story starts here.</h3>
          <p>
            There are no holdings in this view yet. Add your first statement to build a portfolio,
            then we can explore it together.
          </p>
          <button className="chat-action" onClick={upload}>
            Add your first statement <ArrowRight size={15} />
          </button>
        </>
      );
    if (topic === 'pnl')
      return (
        <>
          <h3>Here’s what your unrealized P&amp;L means.</h3>
          <p>
            It’s the recorded value of your remaining investments, minus their acquisition cost,
            including recorded purchase fees. Sold units are removed using FIFO.
          </p>
          <div className="chat-answer-stat">
            <span>Unrealized P&amp;L</span>
            <strong>{fmtMoney(metrics.gain, privacy)}</strong>
            <small>
              Calculated across {metrics.gainCoverage} holdings with both a price and known cost.
            </small>
          </div>
          <p>
            {metrics.missingCosts
              ? `${metrics.missingCosts} holdings are missing acquisition costs and excluded from this number. `
              : ''}
            Prices are the latest saved quotes, not live market prices. Dividends, realized gains,
            and estimated selling taxes are separate.
          </p>
          <Link className="chat-source" href="/holdings">
            Source: recorded holdings and FIFO lots <ChevronRight size={14} />
          </Link>
        </>
      );
    if (topic === 'allocation')
      return (
        <>
          <h3>Here’s where your money is invested.</h3>
          <p>
            Your allocation uses the latest recorded value for each priced holding in the current
            portfolio scope.
          </p>
          {allocationChart()}
          <Link className="chat-source" href="/allocation">
            Explore the full allocation <ChevronRight size={14} />
          </Link>
        </>
      );
    if (topic === 'health')
      return (
        <>
          <h3>A little housekeeping, more clarity.</h3>
          <div className="chat-checklist">
            <p>
              <span>{metrics.missingCosts}</span> holdings with missing acquisition costs
            </p>
            <p>
              <span>{metrics.missingPrices}</span> holdings without a price
            </p>
            <p>
              <span>{stale.length}</span> holdings with quotes over seven days old
            </p>
          </div>
          <p>
            Missing history can make profit unavailable even when a statement gives us the current
            balance.
          </p>
          <Link className="chat-source" href="/health">
            Review portfolio health <ChevronRight size={14} />
          </Link>
        </>
      );
    return (
      <>
        <h3>Your portfolio, at a glance.</h3>
        <p>
          You have {holdings.length} open holdings in the current view. Here’s the value supported
          by your saved statements and quotes.
        </p>
        <div className="chat-answer-stat">
          <span>Recorded portfolio value</span>
          <strong>{fmtMoney(metrics.value, privacy)}</strong>
          <small>
            {metrics.missingPrices
              ? `${metrics.missingPrices} unpriced holdings excluded`
              : 'Based on your latest saved prices'}{' '}
            · As of {asOf || '—'}
          </small>
        </div>
        <p>
          {metrics.missingCosts
            ? `${metrics.missingCosts} holdings need purchase history before we can calculate their profit.`
            : 'Ask about your returns or allocation to look a little closer.'}
        </p>
        <Link className="chat-source" href="/holdings">
          Source: your portfolio holdings <ChevronRight size={14} />
        </Link>
      </>
    );
  }
  return (
    <div className="moniq-chat">
      <div className="chat-workbench">
        <header className="chat-topline">
          <div>
            <span className="chat-live-dot" />
            <span>Your private money companion</span>
            <span className="chat-preview-badge">Preview</span>
          </div>
          <div className="chat-topline-actions">
            <button
              title="Start a new conversation"
              aria-label="Start a new conversation"
              onClick={() => {
                setMessages([]);
                setDraft('');
                input.current?.focus();
              }}
            >
              <MessageSquarePlus size={18} />
            </button>
            <button
              className="chat-mobile-context"
              onClick={() => setRailOpen(!railOpen)}
              aria-expanded={railOpen}
            >
              <ChartPie size={18} />
              <span>Portfolio</span>
            </button>
          </div>
        </header>
        <div className="chat-scroll">
          {!messages.length ? (
            <section className="chat-welcome">
              <div className="chat-greeting-mark">
                <BrandMark />
                <span className="chat-spark">
                  <Sparkles size={13} />
                </span>
              </div>
              <div className="chat-eyebrow">KNOW YOUR MONEY. FIND YOUR CALM.</div>
              <h1>
                All your money.
                <br />
                <em>A little more clarity.</em>
              </h1>
              <p>
                From “where do I start?” to “now I understand.”
                <br className="chat-desktop-break" /> Bring your statements. We’ll take it from
                there.
              </p>
              <button className="chat-upload-card" onClick={upload}>
                <span className="chat-upload-icon">
                  <FileUp size={25} strokeWidth={1.5} />
                </span>
                <span>
                  <strong>Start with your statement</strong>
                  <small>CAS, broker tradebook, or depository statement</small>
                </span>
                <span className="chat-upload-arrow">
                  <ArrowUp size={19} />
                </span>
              </button>
              <div className="chat-upload-caption">
                <LockKeyhole size={12} /> Processed on your device. Always yours.
              </div>
              <div className="chat-suggestions-label">
                <span />
                Or, start with a question
                <span />
              </div>
              <div className="chat-suggestions">
                {suggestions.map((s) => (
                  <button key={s.topic} onClick={() => send(s.text)}>
                    <s.icon size={20} strokeWidth={1.6} />
                    <strong>{s.label}</strong>
                    <span>{s.detail}</span>
                    <ArrowRight className="chat-suggestion-arrow" size={15} />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div
              className="chat-thread"
              role="log"
              aria-label="Conversation"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((message) => (
                <article className="chat-turn" key={message.id}>
                  <div className="chat-user-message">
                    {privacy ? 'Message hidden in privacy mode' : message.question}
                  </div>
                  <div className="chat-assistant-message">
                    <div className="chat-answer-avatar">
                      <BrandMark />
                    </div>
                    <div className="chat-answer-content">
                      <div className="chat-answer-byline">
                        Moniq <span>On-device insight</span>
                      </div>
                      {answer(message.topic)}
                      <div className="chat-answer-footer">
                        <ShieldCheck size={13} />{' '}
                        {mode === 'sample'
                          ? 'Based on fictional sample data'
                          : 'Based on your local portfolio'}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
              <div ref={end} />
            </div>
          )}
        </div>
        <div className="chat-composer-dock">
          {messages.length > 0 && (
            <div className="chat-followups">
              <button onClick={() => send('Check my portfolio health')}>
                What needs attention?
                <ArrowRight size={13} />
              </button>
              <button onClick={() => send('How are my investments allocated?')}>
                Explore allocation
                <ArrowRight size={13} />
              </button>
            </div>
          )}
          <div className="chat-composer">
            <textarea
              ref={input}
              aria-label="Ask Moniq about your portfolio"
              placeholder="What would you like to understand about your money?"
              value={draft}
              maxLength={1200}
              rows={2}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <div className="chat-composer-tools">
              <button onClick={upload} aria-label="Attach a statement" title="Add a statement">
                <Paperclip size={18} />
                <span>Add statement</span>
              </button>
              <div>
                <span className="chat-local-label">
                  <span />
                  Local &amp; private
                </span>
                <button
                  className="chat-send"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  onClick={() => send()}
                >
                  <ArrowUp size={19} />
                </button>
              </div>
            </div>
          </div>
          <p className="chat-composer-note">
            Guided preview · Answers from saved data · No external AI connection
          </p>
        </div>
      </div>
      <aside
        className={`chat-context ${railOpen ? 'chat-context-open' : ''}`}
        aria-label="Portfolio context"
      >
        <header>
          <span>YOUR MONEY, IN CONTEXT</span>
          <button
            className="chat-context-close"
            onClick={() => setRailOpen(false)}
            aria-label="Close portfolio context"
          >
            <X size={18} />
          </button>
          <span className="chat-context-dot" />
        </header>
        <div className="chat-snapshot">
          <div className="chat-snapshot-top">
            <span>Portfolio snapshot</span>
            <Layers3 size={17} />
          </div>
          <strong>{fmtMoney(metrics.value, privacy)}</strong>
          <div className="chat-snapshot-note">
            {holdings.length} holdings ·{' '}
            {mode === 'sample' ? 'Sample portfolio' : 'Private portfolio'}
          </div>
          <div className="chat-snapshot-bottom">
            <span>Unrealized P&amp;L</span>
            <b>{fmtMoney(metrics.gain, privacy)}</b>
          </div>
        </div>
        <section className="chat-context-section">
          <div className="chat-section-heading">
            <h2>Asset mix</h2>
            <Link href="/allocation" aria-label="View asset allocation">
              <ArrowRight size={16} />
            </Link>
          </div>
          {allocationChart()}
        </section>
        <section className="chat-context-section">
          <div className="chat-section-heading">
            <h2>Your statements</h2>
            <button aria-label="Add a statement" onClick={upload}>
              <Plus size={17} />
            </button>
          </div>
          {activeBatches.length ? (
            activeBatches.slice(0, 3).map((batch) => (
              <div className="chat-file" key={batch.id}>
                <FileText size={20} />
                <div>
                  <b>{privacy ? 'Private statement' : batch.filename}</b>
                  <small>{batch.count} imported records</small>
                </div>
                <Check size={14} />
              </div>
            ))
          ) : (
            <div className="chat-no-files">
              <FileText size={23} strokeWidth={1.4} />
              <p>
                A clearer picture starts
                <br />
                with your first statement.
              </p>
              <button onClick={upload}>
                Add a statement <Plus size={13} />
              </button>
            </div>
          )}
        </section>
        <button className="chat-insight-card" onClick={() => send('Check my portfolio health')}>
          <span>
            <Sparkles size={16} /> A LITTLE CLARITY
          </span>
          <strong>
            {metrics.missingCosts
              ? 'Your balance isn’t always your profit.'
              : 'Good questions. Better understanding.'}
          </strong>
          <p>
            {metrics.missingCosts
              ? 'Missing purchase history? Let’s see what’s needed to complete the picture.'
              : 'Understand the numbers behind your portfolio, one question at a time.'}
          </p>
          <span className="chat-insight-link">
            Let’s take a look <ArrowRight size={14} />
          </span>
        </button>
        <div className="chat-trust">
          <ShieldCheck size={20} />
          <div>
            <b>Your money stays yours.</b>
            <p>
              Encrypted on your device.
              <br />
              No bank credentials. No money movement.
            </p>
          </div>
        </div>
        <Link className="chat-dashboard-link" href="/">
          Open full dashboard <ArrowRight size={15} />
        </Link>
      </aside>
      {importOpen && (
        <DialogFrame
          title="Bring your money into focus"
          description="Add a statement to your private portfolio."
          close={() => {
            if (!busy) setImportOpen(false);
          }}
        >
          <div className="chat-import-body">
            {readOnly ? (
              <div className="chat-import-gate">
                <div className="chat-greeting-mark">
                  <BrandMark />
                </div>
                <h3>Your statements deserve a private space.</h3>
                <p>
                  You’re exploring the sample portfolio. Open your private vault to import real
                  statements. Files will be processed locally, and you can review every record
                  before saving.
                </p>
                <button
                  className="primary"
                  disabled={busy || loading}
                  onClick={() => {
                    setImportOpen(false);
                    switchMode();
                  }}
                >
                  <LockKeyhole size={16} /> Open private vault <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <Imports
                state={state}
                privacy={privacy}
                request={request}
                busy={busy}
                onMember={() => {
                  setImportOpen(false);
                  setForm('member');
                }}
              />
            )}
          </div>
        </DialogFrame>
      )}
    </div>
  );
}
