# Moniq architecture

Moniq is a Next.js App Router application. Route files select a feature view and metadata; shared layout and state survive navigation. Financial records remain in the browser vault.

## Routes

| URL             | View                                                                  |
| --------------- | --------------------------------------------------------------------- |
| `/`             | Portfolio overview                                                    |
| `/chat`         | Ask Moniq guided conversation and statement import                    |
| `/holdings`     | Positions and open lots                                               |
| `/allocation`   | Asset allocation, company look-through and fund overlap               |
| `/prices`       | Public market-price refresh status and automatic-refresh preference   |
| `/performance`  | Recorded cash-flow XIRR and per-holding performance                   |
| `/deposits`     | Fixed-deposit details, balances and maturity dates                    |
| `/inbox`        | Corporate-action proposals, approval, rejection and undo              |
| `/alerts`       | On-device maturity, data freshness and review reminders               |
| `/transactions` | Transaction search, export, and reversals                             |
| `/imports`      | Statement preview and import                                          |
| `/reconcile`    | Statement reconciliation                                              |
| `/tax`          | Recorded gains and income                                             |
| `/health`       | Missing costs, missing prices, stale quotes, and incomplete disposals |
| `/settings`     | Household members and vault backups                                   |

`features/workspace/navigation.ts` maps stable page IDs to URLs and labels. Sidebar links support browser history, direct navigation, and opening another tab. UI labels never become storage identifiers. Private section pages use noindex metadata; only the public root appears in the sitemap.

## Ownership and dependencies

- `app/` owns route composition, document metadata, app icons, and global styles. Route files stay small and server-rendered.
- `features/` owns user workflows and their client-side views. A view reads the shared workspace context and passes explicit props to its reusable feature components.
- `components/layout/` owns the persistent frame. `components/ui/` owns reusable UI without vault orchestration. `components/brand/` owns the mark.
- `lib/domain/` owns data models and financial calculations. The browser ledger applies validated mutations; it delegates statement classification to `lib/statements/`.
- `lib/statements/` owns parsing and classification. Its browser adapter loads local PDF assets; the Node adapter supports tests and offline processing. Client components must not import the Node adapter.
- `lib/storage/` owns IndexedDB reads, revision-checked writes, and session persistence. It calls the domain and encryption modules.
- `lib/security/` owns encryption and browser security policy. Keep existing vault format, salts, database names, and preference keys stable unless a separate migration is designed.
- `lib/legacy/` owns SQLite compatibility for export and regression tests. It must never enter the client bundle.

## State and lifecycle

`app/(workspace)/layout.tsx` mounts one `WorkspaceProvider` and `WorkspaceShell`. The controller owns workspace mode, unlocked key, loaded snapshot, shared filters, mutation feedback, and dialog state. `usePortfolio` computes holdings and data-quality information from the snapshot. `useVaultAutoLock` owns idle tracking and cleanup.

Route navigation does not remount the provider or re-unlock the vault. The URL determines the active page; changing it clears transient search, menu, and dialog state. Unlocking a direct link returns to the requested section. Full refresh still restores the existing tab session through the vault-session module. Passwords and portfolio content never go into routes, query strings, or SEO metadata.

## Adding a feature

1. Add a focused workflow/view under `features/<feature>/`.
2. Add a route under `app/(workspace)/<route>/page.tsx` and export its metadata.
3. Register its page ID, label, and navigation entry in `features/workspace/navigation.ts`.
4. Keep calculations in the domain layer and persistence in the storage layer. Use shared UI controls where appropriate.
5. Add behavior tests for new calculations or mutations and update route coverage. Run `npm test`, `npm run typecheck`, `npm run build`, and `npm run format:check`.

Tailwind utilities style the components. Shared design tokens, responsive breakpoints, and element defaults live in `app/styles/globals.css`. Use spacing utilities and named theme tokens instead of fixed pixel values in components. Brand asset generation uses `app/icon.svg` as its source (`npm run assets:brand`). `SITE_URL` configures production SEO as described in the README.

The Ask Moniq companion lives in `features/chat/`. `ChatAgentProvider` owns session conversations, the draft, and the selected character across workspace navigation. `/chat` presents the full agent window; other workspace routes expose the same conversations through a floating launcher. `PortfolioAnswer` uses deterministic topic matching and saved portfolio data, with no external AI connection. Plan mode adds a guided review checklist. The attachment action opens the existing statement import workflow.

Conversation content stays in memory, is capped at 20 conversations and 50 turns per conversation, and clears on refresh, vault lock, or portfolio-scope changes. Privacy mode masks question text and portfolio values. Only the selected character ID is saved in browser preferences. Generated character artwork is bundled locally under `public/companions/`; no remote images or third-party scripts are loaded.

Finance workflows live in `features/finance/`; validation, exposure, overlap, proposals and alerts are in `lib/domain/finance.ts`. Additive finance records use `moniq-finance-v1` in the existing metadata table. `ledgerSnapshot` exposes optional `finance` data, defaulting to empty data for existing vaults. Full-backup validation checks records and owner references.

FD ledger amounts use cash-balance semantics alongside EPF/PPF. SPLIT and BONUS entries are replayed before ordinary transactions on the effective date. Corporate approvals re-check the original holding history, require complete lots for share changes, and create one reversible ledger entry. Post-action pricing is required. The inbox currently reviews manually proposed corporate actions; statement imports keep their existing preview flow. Corporate-action/disclosure feeds, phone notifications and filing-ready corporate-action tax treatment are outside this implementation.

`lib/market/feed-server.ts` is server-only and downloads the same public AMFI/NSE bulk files for every client. `/api/market-prices` is GET-only and accepts no query parameters or portfolio input. Parsed public prices are cached in server memory; household identity never enters that code. `lib/market/prices.ts` matches exact identifiers locally and refuses stale or ambiguous matches. `MarketPricesProvider` survives route navigation, cancels outstanding downloads on lock and controls optional foreground refresh. `syncPrices` checks current holdings and saved quote dates again inside the vault mutation.

`lib/domain/performance.ts` derives external invested-asset flows, excludes retained interest from receipts and solves conventional cash flows using bounded log-rate bisection. Non-conventional flows are withheld rather than selecting one possible root. Missing acquisition/valuation coverage prevents a result. `lib/domain/allocation-targets.ts` validates household/owner weights and calculates drift across the full owner scope; missing valuations suppress actionable adjustments in the view. Finance metadata adds optional `targets` and `autoPrices`; quotes add optional `source`. Older backups remain valid.

NPS uses the existing unit-based `nps` ledger kind. Optional `finance.npsSchemes` adds owner/account-specific tier, pension fund manager and scheme classification; older vaults and records need no migration. `lib/domain/nps.ts` validates metadata and discovers unclassified schemes from existing records. `npsRecord` saves a dated NAV alongside a contribution, withdrawal or closing balance in the same vault mutation. Closing balances never synthesize cost history. NAV identity remains `(kind, symbol)` across accounts, so conflicting tier/manager/class metadata for a shared scheme identifier is rejected. Manual NPS NAVs are separate from AMFI/NSE refresh.
