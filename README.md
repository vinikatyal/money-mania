# Moniq

A privacy-first household portfolio workbench inspired by the open-source [Chavanni](https://github.com/shantanugoel/chavanni) project. Moniq is a Next.js/TypeScript web app; financial information is processed and stored **on your device**, not in a hosted database.

## Run locally or deploy

Requires Node.js 22.13 or later (Node.js 24 LTS recommended).

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The read-only fictional sample loads without creating a vault. Click **Open private vault**, choose a strong local password, and add your household's investments.

```sh
npm run build      # Production build
npm start          # Serve the production build locally
npm run typecheck  # TypeScript checks
npm test           # Ledger, import and encryption regression tests
npm run format     # Format source code
npm run format:check
```

Vercel: select the Next.js framework preset, use `npm run build`, and leave the Output Directory override disabled. No database, backend credentials, or environment variables are needed. The build copies the PDF worker and fonts from installed dependencies into local static assets; no CDN is needed. For self-hosting, use HTTPS (localhost also supports Web Crypto).

Development writes to `.next-dev/` and production builds use `.next/`. Do not rebuild a directory while its server is running. Generated build directories can be safely cleared after stopping the server; do not delete the legacy `data/` directory if you have records there.

## How the private vault works

- Real records are kept only in an **IndexedDB** vault inside the current browser profile and site origin.
- AES-256-GCM encrypts the complete ledger, with a fresh random IV per save. A non-exportable key is derived from your password with PBKDF2-SHA-256, 600,000 iterations, and a random 16-byte salt. The password is never persisted. The derived key is retained for the active tab session as described below.
- Refreshing the page restores the active vault session in the same tab and reloads saved account and statement details. Clicking **Lock vault** requires your password again. Switching back to the sample workspace also locks the vault. The session stores a non-extractable key in browser IndexedDB with an expiry and a tab-scoped session identifier; passwords are never saved. The vault automatically locks after 15 minutes without activity (pending transactions or imports are allowed to finish first). Unsaved edits may be lost when the vault locks.
- Imports are parsed in the browser. PDF passwords and source statement bytes are not sent to a server or stored. The application does not expose personal financial-data API endpoints. The optional market-price route serves the same public bulk feed to everyone and accepts no portfolio parameters.
- IndexedDB compare-and-write transactions prevent simultaneous tabs from silently overwriting each other's edits. Imports persist only after validation completes.
- Sample data is fictional and read-only. The real vault starts empty.

No remote account, login service, or portfolio synchronization is used. Optional market-price refresh downloads public AMFI/NSE files through the app server; all matching and vault updates happen locally. Separate devices, browsers, and origins (including localhost vs. Vercel) have separate vaults. An encrypted backup is the supported way to transfer your portfolio. There is no password reset; if you lose the password, your encrypted data cannot be recovered. Clearing browser/site data or storage eviction may remove the vault. Keep encrypted backups and use a unique, strong password.

## Security controls and residual risk

- Production HTML uses a per-request Content Security Policy nonce with strict-dynamic; arbitrary inline scripts and inline event handlers are blocked. Development mode permits eval for hot reload; inline CSS is permitted for charts. The Next.js server renders only the public app shell to attach a fresh nonce, never financial records.
- Network requests are limited to the app origin, native form submissions and embedded frames are blocked, and referrer, MIME-sniffing and device-permission headers are restricted.
- Vault password fields disable autocomplete, never submit a native form, and are cleared when an unlock/create/restore attempt starts. Moniq does not persist passwords; browsers and password-manager extensions can ignore autocomplete settings, so choose Never if offered a save prompt.
- CSV exports quote cells and neutralize common formula prefixes; spreadsheet-specific behaviors vary. JSON and CSV snapshot exports are unencrypted and may contain sensitive information; prefer encrypted vault backups.
- PDF import uses a locally served PDF.js worker with eval, XFA and WASM disabled. Statement imports have file, page and row limits and require validation before saving. Only import statements from trusted sources.
- Dependency checks and automated regression tests complement, but do not replace, an independent security assessment.

Encryption at rest does not protect an unlocked vault against malicious browser extensions, a compromised device, or untrusted application updates. Only use a deployment you trust. Authenticated encryption detects modified vault contents but cannot determine whether a valid old encrypted backup was substituted or an imported statement is accurate. No server-side account or password reset exists.

## Backup and restore

1. Unlock the real workspace and open **Settings → Back up vault**.
2. Save the encrypted `moniq-vault.json` file somewhere secure.
3. In an empty browser vault, choose **Restore an encrypted backup**, select the file, and enter the original vault password.

Encrypted backups contain the full ledger, including reversed transactions, batch history, balances and quote metadata. Restore never replaces an existing vault. The separate JSON snapshot and CSV options export active records only.

### Migrate previous local SQLite records

Previous Next.js SQLite files remain untouched. To move a legacy real workspace, stop the old app and export its full local ledger to a new file:

```sh
npm run export:local -- /absolute/path/ledger-backup.json
```

Optionally add a second argument specifying the original `portfolio.sqlite` file. The command opens SQLite read-only and refuses to overwrite an existing output file. The temporary JSON contains sensitive unencrypted information. Open the new private vault, go to **Settings → Import existing ledger backup**, select the export, then create an encrypted backup and securely handle or remove the temporary file. Import is allowed only into an empty real vault.

If a previous version already stored financial data in a remote database, removing the integration does **not** delete that data. Export it using the old deployment before retiring it, then delete the remote records/project yourself after confirming backups if you no longer need it.

## Project structure

```text
app/
  (workspace)/       Route pages and the persistent workspace layout
  styles/            Base CSS and Moniq theme tokens
  layout.tsx         Public metadata, structured data, and document shell
  manifest.ts        App identity and home-screen icons
  robots.ts          Environment-aware crawler policy
  sitemap.ts         Public root URL
components/
  brand/             Moniq logo
  layout/            Sidebar, header, scopes, and workspace shell
  ui/                Shared controls, tables, chart, and accessible dialog frame
features/
  workspace/         Shared provider, controller, navigation, and overlays
  vault/             Vault access screen and idle-lock behavior
  portfolio/         Overview, holdings, allocation, and derived portfolio state
  transactions/      Transaction history, entry dialog, and CSV export
  imports/           Statement selection, preview, and import
  reconciliation/    Statement-to-ledger balance comparison
  reports/           Data health and gains/income
  settings/          Family members, backups, and settings
lib/
  domain/            Models, FIFO calculations, browser ledger, sample records
  statements/        CSV/PDF/XLSX parsing and browser/Node file adapters
  storage/           IndexedDB and active vault-session persistence
  security/          Encryption and CSP/idle-timeout policy
  seo/               Public site identity and URL configuration
  utils/             Formatting, download, keyboard, and browser preferences
  legacy/            SQLite migration support (not imported by the app)
scripts/             PDF assets, brand assets, and offline ledger migration
tests/               Domain, parsing, vault, routes, privacy, and SEO checks
docs/                Architecture and design guidance
```

See [the architecture guide](docs/architecture.md) for boundaries, routes, and how to add a feature. The workspace layout preserves the unlocked vault and shared filters across client navigation; each route has its own view and metadata. Storage names and encrypted backup formats remain compatible with existing vaults.

## Supported workflows

- Household and per-member/asset-class portfolio views
- Manual transactions, FIFO open lots, realized gains and income
- NPS Tier I/Tier II scheme tracking by owner, account and pension fund manager; contributions, withdrawals, manual NAVs, closing balances and E/C/G/A/composite asset mix. Older NPS entries remain visible with unclassified details until edited. NPS statement PDF parsing and automatic NPS NAV downloads are not supported.
- Manual dated quotes and valuation history
- Detailed and summary mutual fund CAS PDF, including password-protected files
- NSDL e-CAS PDF: NSDL/CDSL demat holdings, bonds, mutual fund folio balances and priced mutual fund transactions. Statement-reported holdings, including sovereign gold bonds under Government Securities, appear in portfolio valuations without creating acquisition lots.
- Zerodha-style delivery tradebook CSV/XLSX, CDSL UDiFF CSV/DPC9, compatible text-based demat CAS, and universal Chavanni CSV
- Statement preview, duplicate detection, import, reversal and reconciliation
- Data-quality warnings, active CSV/JSON export and encrypted vault backup

## Limitations

The original Python SQLite schema, historical market-price backfill, exchange corporate-action feeds, mergers and fractional entitlements, NPS statutory tax/withdrawal/annuity rules, automatic fund-disclosure feeds, TWR/benchmark comparison, filing-ready tax calculations, scanned PDFs and unsupported broker formats are not fully ported. The portfolio uses the latest statement closing balance plus later recorded unit movements when ledger units do not reconcile. Unknown acquisition costs and unrealized returns are excluded rather than estimated. FIFO gains remain based on recorded transactions. JavaScript number calculations require verification before accounting or tax use. This is a personal portfolio tool, not institutional accounting software.

## Credit

Inspired by Shantanu Goel's MIT-licensed [Chavanni](https://github.com/shantanugoel/chavanni).

## Search and brand assets

Set `SITE_URL` to your public origin (for example `https://your-domain.com`) before the production build. This configures canonical and social URLs and the root sitemap entry. Without it, and on Vercel preview deployments, robots metadata disables indexing. For other staging hosts, omit `SITE_URL`. Robots directives are discovery controls, not access control.

Moniq includes SVG/ICO favicons, an Apple touch icon, Android home-screen icons, a web app manifest, and a 1200 × 630 social preview. Regenerate assets from `app/icon.svg` using `npm run assets:brand`. The manifest supplies app branding; no offline service worker is installed. Social metadata describes the product and never includes vault records. The public root is the only sitemap entry. Dashboard subpages have their own URLs and use `noindex` metadata.

### Fixed deposits, exposure and review

- **Fixed deposits** (`/deposits`): record principal by owner, bank/account and receipt reference, optional annual rate and maturity date, credited interest, withdrawals and bank-reported closing balances. Rates are informational; interest is never accrued automatically. FD balances participate in portfolio value and allocation. A closing balance supplies valuation, not income or unknown acquisition costs. Universal CSV supports `kind=fd` and `fd_reference` (or `ticker`).
- **Allocation** (`/allocation`): paste dated company disclosures using `isin,name,weight` CSV, preview and save with a source reference. Look-through combines priced direct shares identified by ISIN with fund company weights. Missing disclosure weights are excluded, not renormalized. Fund overlap sums minimum shared company weights and is a lower bound for partial disclosures, not correlation. Latest disclosures on or before the valuation date are used; no automatic downloads occur.
- **Review inbox** (`/inbox`): manually propose splits/consolidations, bonuses and dividend receipts from verified sources. Review the impact, approve or reject, and undo approvals when no later transactions or balances depend on them. Holdings are checked again before approval. Splits preserve costs; bonuses create zero-cost lots at the effective date. Only whole-share entitlements with complete acquisition history are supported. Prices before a split or bonus are excluded until a post-action quote is recorded. Statement imports retain their separate preview/commit workflow.
- **Alerts** (`/alerts`): in-app reminders for FD maturity within 30 days (including overdue deposits), missing/stale prices, disclosures older than 90 days and pending corporate actions. Dismiss or restore reminders. No background delivery, exchange feed or phone webhook is enabled.

These records live in the existing encrypted vault's versioned metadata and full backups. Older vaults load with empty finance metadata. Transaction CSV exports do not contain deposit details, disclosures, proposals or alert preferences; use a full encrypted backup to preserve them. Approval protects earlier transaction history from changes until the action is undone.

### Market prices, performance and target allocation

- **Market prices** (`/prices`): one-click refresh of AMFI NAVs and NSE EQ-series daily closing prices. AMFI matches exact ISINs or scheme codes; NSE matches exact ISINs or symbols. No fuzzy matching or personal portfolio uploads. Same-day and newer saved prices are retained, including manual overrides. Stale (>7 days), ambiguous and unsupported prices are skipped with reasons. An optional preference checks every six hours while the vault is unlocked and the tab visible, with a check on reopening. It is off by default and does not run after the app closes.
- `/api/market-prices` is a read-only, parameter-free public-feed route. It fetches only fixed AMFI/NSE endpoints, rejects redirects, caps downloads at 8 MB and decompressed CSVs at 12 MB, times out failed sources, and reuses an in-process public cache. The browser's same-origin CSP remains unchanged. Quotes carry their source and source date; daily values are not live intraday prices. Source outages are reported separately and never clear existing prices. NSE availability depends on the deployment region/network.
- **Performance** (`/performance`): ACT/365 XIRR and net investment gain for the selected household/member and asset scope, including closed positions. Fees and cash income are included; credited FD/EPF/PPF interest is included only in the balance. Values use saved quotes on or before the chosen date. Unmatched disposals, missing prices/costs or unreconciled balances block the rate. Opening lots and saved endpoint values are disclosed as limitations. For cash flows with more than one sign change, the calculator withholds XIRR instead of choosing a potentially ambiguous root. TWR and benchmark comparison are not included.
- **Allocation targets** (`/allocation`): user-defined asset-class percentages for the household or each owner, with current weights, percentage-point drift, rupee gaps, and a hypothetical new-money-only allocation. Targets must total 100%; there is no recommended default. Owner scope applies but the asset-class filter does not. Missing valuations suppress adjustment amounts. Plans use saved prices and do not include tax, fees or execution.

Targets, automatic-refresh preference and sourced quotes are included in encrypted full backups. Prior vaults need no migration and start with no targets and automatic refresh disabled.

Public source references: [AMFI NAV downloads](https://www.amfiindia.com/net-asset-value/nav-download) and [NSE daily reports](https://www.nseindia.com/all-reports).
