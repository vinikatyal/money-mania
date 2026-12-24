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
        <div
          className={
            'chat-allocation-track h-2.25 flex gap-0.75 rounded-control-sm overflow-hidden mb-3.25 [&_span]:min-w-0.25 [&_span]:rounded-2xs'
          }
          aria-label="Allocation by recorded value"
        >
          {allocations.map((a) => (
            <span
              key={a.kind}
              style={{ width: `${(a.value / total) * 100}%`, background: a.color }}
            />
          ))}
        </div>
        {allocations.slice(0, 5).map((a) => (
          <div
            className={
              'chat-allocation-row flex justify-between items-center text-caption my-2.5 mx-0 [&>span]:flex [&>span]:items-center [&>span]:gap-1.75 [&>span]:text-(--chat-muted) [&_i]:w-1.5 [&_i]:h-1.5 [&_i]:rounded-2xs [&_b]:font-medium'
            }
            key={a.kind}
          >
            <span>
              <i style={{ background: a.color }} />
              {kindLabel[a.kind]}
            </span>
            <b>{privacy ? '••%' : `${Math.round((a.value / total) * 100)}%`}</b>
          </div>
        ))}
        {!allocations.length && (
          <p className={'chat-muted text-label text-(--chat-muted)'}>
            Add a statement with prices to see your allocation.
          </p>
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
          <button
            className={
              'chat-action inline-flex items-center gap-2.25 py-2.75 px-3.75 rounded-button [background:#123f38] text-[#fff] my-2 mx-0 text-xs'
            }
            onClick={upload}
          >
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
          <div
            className={
              'chat-followups flex gap-2 flex-wrap mb-3 [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.75 [&_button]:border [&_button]:border-solid [&_button]:border-(--chat-line) [&_button]:py-2 [&_button]:px-2.75 [&_button]:rounded-panel-sm [&_button]:text-(--chat-muted) [&_button]:text-caption [&_button:hover]:bg-(--chat-soft)'
            }
          >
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
          <button
            className={
              'chat-action inline-flex items-center gap-2.25 py-2.75 px-3.75 rounded-button [background:#123f38] text-[#fff] my-2 mx-0 text-xs'
            }
            onClick={upload}
          >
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
          <div
            className={
              'chat-answer-stat rounded-card py-4.5 px-5 bg-(--chat-soft) border border-solid border-(--chat-line) my-4 mx-0 [&>span]:text-label [&>span]:text-(--chat-muted) [&>strong]:block [&>strong]:text-display-lg [&>strong]:font-book [&>strong]:tracking-title [&>strong]:my-2 [&>strong]:mx-0 [&>strong]:[overflow-wrap:anywhere] [&>small]:text-caption [&>small]:text-(--chat-muted)'
            }
          >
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
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/holdings"
          >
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
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/allocation"
          >
            Explore the full allocation <ChevronRight size={14} />
          </Link>
        </>
      );
    if (topic === 'health')
      return (
        <>
          <h3>A little housekeeping, more clarity.</h3>
          <div
            className={
              'chat-checklist border border-solid border-(--chat-line) rounded-xl py-1 px-3.75 [&_p>span]:inline-grid [&_p>span]:place-items-center [&_p>span]:w-5.75 [&_p>span]:h-5.75 [&_p>span]:bg-(--chat-soft) [&_p>span]:rounded-control-sm [&_p>span]:mr-1.75 [&_p>span]:font-semibold [&_p>span]:text-(--chat-ink)'
            }
          >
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
          <Link
            className={
              "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
            }
            href="/health"
          >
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
        <div
          className={
            'chat-answer-stat rounded-card py-4.5 px-5 bg-(--chat-soft) border border-solid border-(--chat-line) my-4 mx-0 [&>span]:text-label [&>span]:text-(--chat-muted) [&>strong]:block [&>strong]:text-display-lg [&>strong]:font-book [&>strong]:tracking-title [&>strong]:my-2 [&>strong]:mx-0 [&>strong]:[overflow-wrap:anywhere] [&>small]:text-caption [&>small]:text-(--chat-muted)'
          }
        >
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
        <Link
          className={
            "chat-source inline-flex items-center gap-1.25 text-label text-[#388c75] no-underline my-2 mx-0 [:root[data-theme='dark']_&]:text-[#6bc9a4]"
          }
          href="/holdings"
        >
          Source: your portfolio holdings <ChevronRight size={14} />
        </Link>
      </>
    );
  }
  return (
    <div
      className={
        'moniq-chat grid grid-cols-[minmax(0,_1fr)_292px] flex-1 min-h-0 bg-(--chat-paper) text-(--chat-ink) wide:grid-cols-[minmax(0,_1fr)_320px] max-laptop:grid-cols-[minmax(0,_1fr)_248px] max-tablet:grid-cols-[minmax(0,_1fr)] max-tablet:relative'
      }
    >
      <div
        className={
          'chat-workbench flex flex-col min-w-0 min-h-0 [background:radial-gradient(ellipse_at_45%_33%,_#e6f7f050,_transparent_60%)]'
        }
      >
        <header
          className={
            'chat-topline min-h-15.25 py-3.5 px-7.5 flex items-center justify-between gap-2.5 text-(--chat-muted) text-label [&>div]:flex [&>div]:items-center [&>div]:gap-2 max-tablet:py-3 max-tablet:px-4.5 max-tablet:min-h-13 max-phone:[&>div]:gap-1.25 max-phone:text-tiny max-phone:px-3.5'
          }
        >
          <div>
            <span
              className={'chat-live-dot w-1.5 h-1.5 rounded-circle [background:#10b981] shrink-0'}
            />
            <span>Your private money companion</span>
            <span
              className={
                'chat-preview-badge text-tiny py-0.5 px-1.5 border border-solid border-(--chat-line) rounded-control-sm text-(--chat-muted)'
              }
            >
              Preview
            </span>
          </div>
          <div
            className={
              'chat-topline-actions [&_button]:min-w-8.5 [&_button]:min-h-8.5 [&_button]:flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-1.5 [&_button]:rounded-lg [&_button:hover]:bg-(--chat-soft) [&_.chat-mobile-context]:hidden max-tablet:[&_.chat-mobile-context]:flex'
            }
          >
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
              className={'chat-mobile-context max-phone:[&_span]:hidden'}
              onClick={() => setRailOpen(!railOpen)}
              aria-expanded={railOpen}
            >
              <ChartPie size={18} />
              <span>Portfolio</span>
            </button>
          </div>
        </header>
        <div
          className={
            'chat-scroll flex-1 min-h-0 overflow-y-auto [scrollbar-width:thin] pt-1 pb-6 px-8.5 max-laptop:px-5.75 max-phone:pt-0 max-phone:pb-5 max-phone:px-4.5 [@media(prefers-reduced-motion:_reduce)]:[scroll-behavior:auto]'
          }
        >
          {!messages.length ? (
            <section
              className={
                "chat-welcome max-w-chat my-0 mx-auto text-center pt-[clamp(12px,_3.2vh,_40px)] [&_h1]:[font-family:Georgia,_'Times_New_Roman',_serif] [&_h1]:text-greeting [&_h1]:leading-greeting [&_h1]:font-normal [&_h1]:tracking-hero [&_h1]:m-0 [&_h1_em]:font-normal [&_h1_em]:text-[#388c75] [&>p]:text-(--chat-muted) [&>p]:leading-prose [&>p]:text-sm [&>p]:mt-4.5 [&>p]:mb-6 [&>p]:mx-0 [:root[data-theme='dark']_&_h1_em]:text-[#6bc9a4] max-laptop:[&_h1]:text-5xl max-tablet:pt-3.75 max-phone:[&_h1]:text-hero-lg max-phone:[&_h1]:tracking-hero-mobile max-phone:[&>p]:text-xs"
              }
            >
              <div
                className={
                  'chat-greeting-mark w-16.75 h-16.75 mt-0 mb-5.25 mx-auto relative grid place-items-center rounded-panel-lg bg-(--surface) border border-solid border-(--chat-line) shadow-greeting [&>svg]:w-11.25 [&>svg]:h-11.25 max-tablet:mb-4.5 max-phone:h-14 max-phone:w-14 max-phone:rounded-panel-sm max-phone:[&>svg]:w-9.5 max-phone:[&>svg]:h-9.5'
                }
              >
                <BrandMark />
                <span
                  className={
                    'chat-spark absolute grid place-items-center -bottom-1 -right-1.25 w-6 h-6 rounded-circle text-[#087b58] [background:#e3f7eb] border-3 border-solid border-(--chat-paper)'
                  }
                >
                  <Sparkles size={13} />
                </span>
              </div>
              <div
                className={
                  'chat-eyebrow text-tiny font-demibold tracking-eyebrow text-(--chat-muted) mb-3.75 max-phone:text-micro max-phone:tracking-eyebrow-mobile'
                }
              >
                KNOW YOUR MONEY. FIND YOUR CALM.
              </div>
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
              <button
                className={
                  "chat-upload-card flex items-center gap-3.5 text-left w-full max-w-upload my-0 mx-auto py-4.25 px-4.75 border border-solid [border-color:#c8e4d6] [background:linear-gradient(115deg,_#edf8f0,_#f3faf6)] rounded-upload shadow-upload [&:hover]:[border-color:#10b981] [&:hover]:shadow-upload-hover [&_strong]:text-sm [&_strong]:block [&_strong]:font-demibold [&_small]:text-caption [&_small]:text-[#668172] [&_small]:block [&_small]:mt-1 [:root[data-theme='dark']_&]:[background:#153b34] [:root[data-theme='dark']_&]:[border-color:#30594c] [:root[data-theme='dark']_&_small]:text-[#a0c1b1] max-phone:py-3.5 max-phone:px-3 max-phone:gap-2.25 max-phone:[&_strong]:text-xs max-phone:[&_small]:text-tiny max-phone:[&_small]:leading-normal"
                }
                onClick={upload}
              >
                <span
                  className={
                    "chat-upload-icon grid place-items-center h-11 w-11 text-[#24775c] [background:#fff9] border border-solid [border-color:#d9ecdf] rounded-xl shrink-0 [:root[data-theme='dark']_&]:[background:#244c40] [:root[data-theme='dark']_&]:text-[#9de3c2] [:root[data-theme='dark']_&]:[border-color:#365d4e] max-phone:w-9 max-phone:h-10"
                  }
                >
                  <FileUp size={25} strokeWidth={1.5} />
                </span>
                <span>
                  <strong>Start with your statement</strong>
                  <small>CAS, broker tradebook, or depository statement</small>
                </span>
                <span
                  className={
                    "chat-upload-arrow h-7.5 w-7.5 grid place-items-center rounded-circle [background:#d8eddf] ml-auto text-[#41755c] shrink-0 [:root[data-theme='dark']_&]:[background:#244c40] [:root[data-theme='dark']_&]:text-[#9de3c2] [:root[data-theme='dark']_&]:[border-color:#365d4e]"
                  }
                >
                  <ArrowUp size={19} />
                </span>
              </button>
              <div
                className={
                  'chat-upload-caption flex items-center justify-center gap-1.25 text-(--chat-muted) text-tiny mt-2.75'
                }
              >
                <LockKeyhole size={12} /> Processed on your device. Always yours.
              </div>
              <div
                className={
                  'chat-suggestions-label flex items-center justify-center gap-3 text-[#8a9691] text-caption mt-6.75 mb-3.75 mx-auto [&>span]:w-12 [&>span]:h-0.25 [&>span]:bg-(--chat-line) max-phone:mt-5.5 max-phone:mb-3 max-phone:mx-0'
                }
              >
                <span />
                Or, start with a question
                <span />
              </div>
              <div
                className={
                  'chat-suggestions grid grid-cols-[repeat(3,_minmax(0,_1fr))] gap-2.5 [&>button]:text-left [&>button]:bg-(--surface) [&>button]:border [&>button]:border-solid [&>button]:border-(--chat-line) [&>button]:rounded-xl [&>button]:py-4.25 [&>button]:px-3.5 [&>button]:relative [&>button]:min-h-27.25 [&>button:hover]:bg-(--chat-soft) [&>button:hover]:[border-color:#b8d7c8] [&>button:hover]:[transform:translateY(-2px)] [&>button>svg:first-child]:text-[#568273] [&>button>svg:first-child]:mb-2.75 [&_strong]:block [&_strong]:text-label [&_strong]:font-semibold [&_span]:block [&_span]:text-tiny [&_span]:text-(--chat-muted) [&_span]:mt-1.25 [&_span]:leading-normal max-laptop:gap-1.75 max-laptop:[&>button]:py-3.25 max-laptop:[&>button]:px-2.5 max-phone:grid-cols-[1fr] max-phone:[&>button]:min-h-14.25 max-phone:[&>button]:py-3 max-phone:[&>button]:pr-8.25 max-phone:[&>button]:pl-10.75 max-phone:[&>button>svg:first-child]:absolute max-phone:[&>button>svg:first-child]:top-4.25 max-phone:[&>button>svg:first-child]:left-3.25 max-phone:[&>button>svg:first-child]:m-0 max-phone:[&>button>svg:first-child]:w-4.25 max-phone:[&_span]:mt-0.5 [@media(prefers-reduced-motion:_reduce)]:[&>button:hover]:[transform:none]'
                }
              >
                {suggestions.map((s) => (
                  <button key={s.topic} onClick={() => send(s.text)}>
                    <s.icon size={20} strokeWidth={1.6} />
                    <strong>{s.label}</strong>
                    <span>{s.detail}</span>
                    <ArrowRight
                      className={'chat-suggestion-arrow absolute right-3 top-4.5 text-[#a7b7ae]'}
                      size={15}
                    />
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div
              className={'chat-thread max-w-chat my-0 mx-auto py-3.5 px-0'}
              role="log"
              aria-label="Conversation"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((message) => (
                <article className={'chat-turn mb-7'} key={message.id}>
                  <div
                    className={
                      "chat-user-message mt-0 mr-0 mb-6 ml-auto w-[fit-content] max-w-[85%] py-3 px-4.5 rounded-tl-2xl rounded-tr-2xl rounded-br-xs rounded-bl-2xl [background:#e7f3ec] text-sm [overflow-wrap:anywhere] whitespace-pre-wrap [:root[data-theme='dark']_&]:[background:#214a40]"
                    }
                  >
                    {privacy ? 'Message hidden in privacy mode' : message.question}
                  </div>
                  <div
                    className={'chat-assistant-message flex items-start gap-3 max-phone:gap-2.25'}
                  >
                    <div
                      className={
                        'chat-answer-avatar w-7 shrink-0 pt-0.75 [&_svg]:w-7 [&_svg]:h-7 max-phone:w-5.75 max-phone:[&_svg]:w-5.75'
                      }
                    >
                      <BrandMark />
                    </div>
                    <div
                      className={
                        'chat-answer-content flex-1 min-w-0 [&_h3]:text-xl [&_h3]:leading-answer [&_h3]:tracking-answer [&_h3]:mt-0 [&_h3]:mb-3 [&_h3]:mx-0 [&_h3]:font-book [&_p]:text-sm [&_p]:leading-prose [&_p]:text-(--chat-muted) [&_p]:my-3 [&_p]:mx-0 max-phone:[&_h3]:text-heading-sm max-phone:[&_p]:text-xs'
                      }
                    >
                      <div
                        className={
                          'chat-answer-byline text-xs font-demibold mb-3.25 [&_span]:text-tiny [&_span]:ml-2 [&_span]:text-(--chat-muted) [&_span]:font-normal'
                        }
                      >
                        Moniq <span>On-device insight</span>
                      </div>
                      {answer(message.topic)}
                      <div
                        className={
                          'chat-answer-footer border-t [border-top-style:solid] border-t-(--chat-line) pt-3 mt-3.5 flex items-center gap-1.25 text-(--chat-muted) text-tiny'
                        }
                      >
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
        <div
          className={
            'chat-composer-dock pt-3 pb-3.75 px-8.5 max-w-composer w-full my-0 mx-auto max-laptop:px-5.75 max-phone:pt-2 max-phone:pb-3 max-phone:px-3.25'
          }
        >
          {messages.length > 0 && (
            <div
              className={
                'chat-followups flex gap-2 flex-wrap mb-3 [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.75 [&_button]:border [&_button]:border-solid [&_button]:border-(--chat-line) [&_button]:py-2 [&_button]:px-2.75 [&_button]:rounded-panel-sm [&_button]:text-(--chat-muted) [&_button]:text-caption [&_button:hover]:bg-(--chat-soft)'
              }
            >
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
          <div
            className={
              "chat-composer bg-(--surface) border border-solid [border-color:#d7e2d9] rounded-composer shadow-composer pt-3.25 pb-2.5 px-3.75 [&:focus-within]:[border-color:#83b9a7] [&:focus-within]:shadow-composer-focus [&_textarea]:w-full [&_textarea]:block [&_textarea]:resize-none [&_textarea]:border-0 [&_textarea]:border-none [&_textarea]:border-current [&_textarea]:[outline:none] [&_textarea]:bg-transparent [&_textarea]:text-(--chat-ink) [&_textarea]:min-h-11.5 [&_textarea]:py-0 [&_textarea]:px-0.5 [&_textarea]:text-xs [&_textarea]:leading-chat [&_textarea:focus-visible]:[outline:none] [&_textarea:focus-visible]:shadow-none [&_textarea::placeholder]:text-[#8c9792] [:root[data-theme='dark']_&]:border-(--chat-line) max-phone:pt-2.75 max-phone:pb-2 max-phone:px-3 max-phone:[&_textarea]:text-lg max-phone:[&_textarea]:min-h-12 max-phone:[&_textarea]:leading-answer"
            }
          >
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
            <div
              className={
                'chat-composer-tools flex items-center justify-between gap-3 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:gap-3 [&>button]:text-(--chat-muted) [&>button]:flex [&>button]:items-center [&>button]:gap-1.75 [&>button]:text-caption [&>button]:min-h-8.5'
              }
            >
              <button onClick={upload} aria-label="Attach a statement" title="Add a statement">
                <Paperclip size={18} />
                <span>Add statement</span>
              </button>
              <div>
                <span
                  className={
                    'chat-local-label [&>span]:w-1.5 [&>span]:h-1.5 [&>span]:rounded-circle [&>span]:[background:#10b981] [&>span]:shrink-0 flex items-center gap-1.25 text-(--chat-muted) text-tiny max-phone:hidden'
                  }
                >
                  <span />
                  Local &amp; private
                </span>
                <button
                  className={
                    'chat-send h-8.25 w-8.25 rounded-button grid place-items-center text-[#fff] [background:#123f38] [&:disabled]:opacity-[0.35]'
                  }
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  onClick={() => send()}
                >
                  <ArrowUp size={19} />
                </button>
              </div>
            </div>
          </div>
          <p
            className={
              'chat-composer-note mt-2.75 mb-0 mx-0 text-center text-(--chat-muted) text-tiny max-phone:text-micro'
            }
          >
            Guided preview · Answers from saved data · No external AI connection
          </p>
        </div>
      </div>
      <aside
        className={`chat-context border-l [border-left-style:solid] border-l-(--chat-line) bg-(--surface) pt-5.75 pb-5 px-5.25 overflow-y-auto [scrollbar-width:thin] min-h-0 [&>header]:flex [&>header]:justify-between [&>header]:items-center [&>header]:text-(--chat-muted) [&>header]:tracking-context [&>header]:text-tiny [&>header]:font-demibold [&>header]:mb-5 wide:px-6.5 max-laptop:pt-5 max-laptop:px-4 max-tablet:hidden max-tablet:[&.chat-context-open]:block max-tablet:[&.chat-context-open]:absolute max-tablet:[&.chat-context-open]:top-0 max-tablet:[&.chat-context-open]:right-0 max-tablet:[&.chat-context-open]:bottom-0 max-tablet:[&.chat-context-open]:left-auto max-tablet:[&.chat-context-open]:z-35 max-tablet:[&.chat-context-open]:w-[min(320px,_100%)] max-tablet:[&.chat-context-open]:shadow-context max-tablet:[&.chat-context-open_.chat-context-dot]:hidden max-tablet:[&.chat-context-open>header]:mb-2.5 ${railOpen ? 'chat-context-open' : ''}`}
        aria-label="Portfolio context"
      >
        <header>
          <span>YOUR MONEY, IN CONTEXT</span>
          <button
            className={
              'chat-context-close hidden max-tablet:grid max-tablet:place-items-center max-tablet:min-w-8.75 max-tablet:min-h-8.75'
            }
            onClick={() => setRailOpen(false)}
            aria-label="Close portfolio context"
          >
            <X size={18} />
          </button>
          <span
            className={'chat-context-dot w-1.5 h-1.5 rounded-circle [background:#10b981] shrink-0'}
          />
        </header>
        <div
          className={
            'chat-snapshot p-4.25 border border-solid border-(--chat-line) bg-(--chat-soft) rounded-card [&>strong]:text-3xl [&>strong]:font-semibold [&>strong]:tracking-snapshot [&>strong]:mt-3 [&>strong]:mb-1.25 [&>strong]:mx-0 [&>strong]:block [&>strong]:[overflow-wrap:anywhere]'
          }
        >
          <div
            className={
              'chat-snapshot-top flex items-center justify-between text-label text-(--chat-muted)'
            }
          >
            <span>Portfolio snapshot</span>
            <Layers3 size={17} />
          </div>
          <strong>{fmtMoney(metrics.value, privacy)}</strong>
          <div className={'chat-snapshot-note text-tiny text-(--chat-muted)'}>
            {holdings.length} holdings ·{' '}
            {mode === 'sample' ? 'Sample portfolio' : 'Private portfolio'}
          </div>
          <div
            className={
              'chat-snapshot-bottom border-t [border-top-style:solid] border-t-(--chat-line) flex justify-between items-center gap-2 mt-4 pt-3 text-tiny [&_b]:font-semibold [&_b]:text-label'
            }
          >
            <span>Unrealized P&amp;L</span>
            <b>{fmtMoney(metrics.gain, privacy)}</b>
          </div>
        </div>
        <section className={'chat-context-section mt-6'}>
          <div
            className={
              'chat-section-heading flex justify-between items-center mb-3 [&_h2]:text-xs [&_h2]:m-0 [&_h2]:font-semibold [&_a]:text-(--chat-muted) [&_a]:grid [&_a]:place-items-center [&_a]:w-6.5 [&_a]:h-6.5 [&_button]:text-(--chat-muted) [&_button]:grid [&_button]:place-items-center [&_button]:w-6.5 [&_button]:h-6.5'
            }
          >
            <h2>Asset mix</h2>
            <Link href="/allocation" aria-label="View asset allocation">
              <ArrowRight size={16} />
            </Link>
          </div>
          {allocationChart()}
        </section>
        <section className={'chat-context-section mt-6'}>
          <div
            className={
              'chat-section-heading flex justify-between items-center mb-3 [&_h2]:text-xs [&_h2]:m-0 [&_h2]:font-semibold [&_a]:text-(--chat-muted) [&_a]:grid [&_a]:place-items-center [&_a]:w-6.5 [&_a]:h-6.5 [&_button]:text-(--chat-muted) [&_button]:grid [&_button]:place-items-center [&_button]:w-6.5 [&_button]:h-6.5'
            }
          >
            <h2>Your statements</h2>
            <button aria-label="Add a statement" onClick={upload}>
              <Plus size={17} />
            </button>
          </div>
          {activeBatches.length ? (
            activeBatches.slice(0, 3).map((batch) => (
              <div
                className={
                  'chat-file flex items-center gap-2.25 py-2.75 px-0 border-b [border-bottom-style:solid] border-b-(--chat-line) [&>svg:first-child]:text-[#758d81] [&>svg:first-child]:shrink-0 [&>svg:last-child]:text-[#10b981] [&>svg:last-child]:ml-auto [&>svg:last-child]:shrink-0 [&>div]:min-w-0 [&_b]:text-caption [&_b]:font-medium [&_b]:block [&_b]:overflow-hidden [&_b]:text-ellipsis [&_b]:whitespace-nowrap [&_small]:text-tiny [&_small]:text-(--chat-muted)'
                }
                key={batch.id}
              >
                <FileText size={20} />
                <div>
                  <b>{privacy ? 'Private statement' : batch.filename}</b>
                  <small>{batch.count} imported records</small>
                </div>
                <Check size={14} />
              </div>
            ))
          ) : (
            <div
              className={
                'chat-no-files border border-dashed border-(--chat-line) py-4.5 px-3 rounded-card-sm text-center text-(--chat-muted) [&>svg]:my-0 [&>svg]:mx-auto [&_p]:text-caption [&_p]:leading-chat [&_p]:my-2.25 [&_p]:mx-0 [&_button]:inline-flex [&_button]:items-center [&_button]:gap-1.25 [&_button]:text-[#388c75] [&_button]:text-caption'
              }
            >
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
        <button
          className={
            "chat-insight-card w-full text-left mt-6 [background:#f4f5ec] p-4 rounded-xl border border-solid [border-color:#e7e9d8] [&>span:first-child]:flex [&>span:first-child]:items-center [&>span:first-child]:gap-1.75 [&>span:first-child]:text-[#8a8d57] [&>span:first-child]:text-micro [&>span:first-child]:tracking-label [&>span:first-child]:font-semibold [&>strong]:[font-family:Georgia,_serif] [&>strong]:font-normal [&>strong]:text-heading [&>strong]:leading-compact [&>strong]:block [&>strong]:mt-3 [&>p]:text-caption [&>p]:text-[#858773] [&>p]:leading-chat [&>p]:mt-2.25 [&>p]:mb-3 [&>p]:mx-0 [:root[data-theme='dark']_&]:[background:#2c3229] [:root[data-theme='dark']_&]:[border-color:#3d4836] [:root[data-theme='dark']_&>p]:text-[#afb79c]"
          }
          onClick={() => send('Check my portfolio health')}
        >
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
          <span
            className={
              "chat-insight-link flex items-center gap-1.75 text-caption text-[#5d7759] [:root[data-theme='dark']_&]:text-[#b4d1a8]"
            }
          >
            Let’s take a look <ArrowRight size={14} />
          </span>
        </button>
        <div
          className={
            'chat-trust flex gap-2.25 mt-6 text-(--chat-muted) [&>svg]:text-[#689681] [&>svg]:shrink-0 [&_b]:text-caption [&_b]:font-medium [&_b]:text-(--chat-ink) [&_p]:text-tiny [&_p]:leading-prose [&_p]:my-1 [&_p]:mx-0'
          }
        >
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
        <Link
          className={
            'chat-dashboard-link flex items-center justify-between pt-4.5 mt-4.5 border-t [border-top-style:solid] border-t-(--chat-line) text-caption text-(--chat-muted) no-underline'
          }
          href="/"
        >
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
          <div className={'chat-import-body p-5 [&_.panel]:mb-3'}>
            {readOnly ? (
              <div
                className={
                  'chat-import-gate text-center p-5 [&_h3]:text-heading-lg [&_h3]:leading-compact [&_p]:text-(--sub) [&_p]:mt-3.75 [&_p]:mb-6 [&_p]:mx-auto [&_p]:max-w-prose-small [&_p]:leading-prose [&_.primary]:my-0 [&_.primary]:mx-auto max-phone:p-1.25'
                }
              >
                <div
                  className={
                    'chat-greeting-mark w-16.75 h-16.75 mt-0 mb-5.25 mx-auto relative grid place-items-center rounded-panel-lg bg-(--surface) border border-solid border-(--chat-line) shadow-greeting [&>svg]:w-11.25 [&>svg]:h-11.25 max-tablet:mb-4.5 max-phone:h-14 max-phone:w-14 max-phone:rounded-panel-sm max-phone:[&>svg]:w-9.5 max-phone:[&>svg]:h-9.5'
                  }
                >
                  <BrandMark />
                </div>
                <h3>Your statements deserve a private space.</h3>
                <p>
                  You’re exploring the sample portfolio. Open your private vault to import real
                  statements. Files will be processed locally, and you can review every record
                  before saving.
                </p>
                <button
                  className={
                    "primary inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap bg-(--brand) text-[#fff] border border-solid border-(--brand) [&:hover:not(:disabled)]:bg-(--brand2) [&:hover:not(:disabled)]:border-(--brand2) [:root[data-theme='dark']_&]:text-[#15382c] min-h-11 rounded-pill-sm shadow-none py-2.75 px-4.75"
                  }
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
