# MoneyMania

A local-first and cloud-ready portfolio workbench inspired by the open-source [Chavanni](https://github.com/shantanugoel/chavanni) project. This is a new, deliberately scoped Next.js/TypeScript implementation, not a drop-in replacement for the original Python application's database or full feature set.

## Getting started

Requirements: Node.js 22.13 or later (Node.js 24 LTS recommended) and npm.

```sh
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The first visit opens an isolated fictional sample portfolio. Switch to the real workspace to add your own family members and investments.

```sh
npm run build      # Production build
npm start          # Serve production build on localhost
npm run typecheck  # TypeScript checks
npm test           # Ledger and database regression tests
npm run format     # Format source code
npm run format:check
```

Development and production artifacts are isolated: `npm run dev` writes to `.next-dev/`, while `npm run build` and `npm start` use the standard `.next/` output directory, compatible with Vercel. Do not run two development servers in the same checkout, or rebuild `.next/` while a production server is serving from it. If you encounter missing webpack chunks or cache files, stop the affected server, remove only its generated build directory, and restart it. The SQLite `data/` directory is independent and must not be removed when clearing build artifacts.

Both launch scripts bind to `127.0.0.1`; do not expose the service to a network without adding authentication and HTTPS. Node's native `node:sqlite` is used, with no Python dependency; Supabase is optional.

## Deploying to Vercel

Select the Next.js framework preset, use `npm run build`, and leave the Output Directory override disabled (Next.js default: `.next`). Use Node.js 22 or 24. The app detects Vercel via its `VERCEL=1` system environment variable; if automatic system variables are disabled, set `NEXT_PUBLIC_MONEYMANIA_HOSTED_DEMO=1` before building.

Without Supabase configuration, Vercel serves a **read-only fictional sample**. Vercel's functions cannot persist a local SQLite database. With Supabase configured, the real workspace is enabled and requires sign-in; the hosted sample remains read-only.

### Enable the private Supabase workspace

1. Create or select a Supabase project.
2. In its **SQL Editor**, run the entire migration in [supabase/migrations/202612220001_moneymania_workspace.sql](supabase/migrations/202612220001_moneymania_workspace.sql). It creates an owner-isolated workspace table with row-level security and revision guards. It does not modify existing project tables.
3. In Supabase **Authentication → Users**, create an email/password user and confirm the email. Disable public sign-ups under Authentication settings if the app is for personal use only. There is no public registration screen.
4. Copy the project URL and **publishable** API key from the dashboard. For local development, copy `.env.example` to `.env.local` and fill in:

   ```dotenv
   SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

   For Vercel, add the same two variables in **Project Settings → Environment Variables** for Production and, if desired, Preview. Never use the secret or service-role key. Do not commit `.env.local`.

5. Restart the local dev server (or redeploy Vercel) after setting the variables. Switch to **Real workspace**, sign in, add a family member, and import your statements. The same Supabase account uses the same ledger across devices and deployments configured with that project.

The cloud ledger is stored as a revisioned JSONB document in Supabase Postgres, with complete normalized records, import metadata and reversals. The existing validation engine runs on an ephemeral in-memory database on each request; the durable cloud data lives exclusively in Supabase. Row-level security isolates users, and concurrent changes use revision checks rather than silently overwriting each other. Auth session tokens are server-managed HTTP-only cookies (secure on Vercel; set `MONEYMANIA_SECURE_COOKIES=1` for self-hosted HTTPS).

Existing local SQLite data is **not uploaded automatically**. Back up your local database, export active CSV transactions from local mode, and import them after sign-in if you wish to transfer them. CSV does not include full audit history, balances, or quotes. To return to the separate local-only workspace, remove the Supabase environment variables and restart. Hosted statement uploads are limited to 3 MB because the existing JSON/base64 transport must fit Vercel's request-body limit; local uploads remain 8 MB. This storage adapter is intended for personal portfolios, not large multi-tenant institutional datasets.

## Project structure

```
app/
  api/ledger/route.ts  Local read/write API
  components/         Dashboard, tables, forms, operational screens
  globals.css         Responsive light and dark theme
  layout.tsx          App metadata and layout
  page.tsx            Workspace shell and navigation
lib/
  model.ts            Domain types and formatting helpers
  ledger.ts           Validation, FIFO matching, portfolio calculations
  csv.ts              CSV parsing, preview and export
  db.ts               SQLite schema, transactions and sample seeding
  supabase.ts         Server-side Auth and PostgREST client
  cloud-ledger.ts     Private Supabase storage adapter
supabase/migrations/  Database schema and row-level security
tests/                Ledger and database regression tests
```

## Local data and privacy

Separate SQLite WAL databases are created on demand in `data/`:

- `portfolio.sqlite`: real workspace
- `sample.sqlite`: fictional sample workspace

The `CHAVANNI_DATA_DIR` environment variable can override the database directory. Data and generated build files are ignored by Git. The ledger and reversals are append-only; an import undo creates reversal records rather than deleting entries. JSON exports contain active records and full PANs; they are not complete database backups. For a database backup, stop the running app first, then copy the database and any SQLite sidecar files together to a secure location.

## Available workflows

- Household and per-member/asset-class portfolio views
- Manual transactions, FIFO open lots, realized gains, and income
- Manual dated quotes and valuation history (not a calculated investment return)
- Detailed and summary mutual fund CAS PDF, including password-protected files
- Zerodha-style delivery tradebook CSV and XLSX, CDSL UDiFF CSV / DPC9, compatible text-based demat CAS, and universal Chavanni CSV
- Statement previews, duplicate detection, transactional import and undo
- Manual statement balance reconciliation
- Data-quality warnings and scoped CSV/JSON export
- Local privacy masking, appearance controls, and separate sample/real data

## Current limitations and migration

This initial port does **not** support opening the original Python SQLite schema, automatic market-price sync, corporate actions, NPS-specific rules, fund look-through, XIRR/TWR, detailed Indian tax classifications or Schedule 112A, passkeys, encrypted backup/restore, or MCP. Realized gains are matched ledger figures, not filing-ready tax advice. Currency and unit calculations use JavaScript numbers with two-decimal money rounding; verify before relying on them for accounting or tax filings.

To migrate transactions, export compatible universal CSV from the original app, create members with matching PANs, then import and review the results. Verify asset types, acquisition lots and balances before relying on the real portfolio. Statements can import reported NAVs and reconciliation balances; manual entries are also supported. Summary/demat holdings do not create opening lots. Import complete transaction history for portfolio values and gains. Unrecognized/scanned PDF layouts, derivative tradebooks, corporate actions, and unpriced depository transfers require manual review; full original parser parity is not claimed. PDF passwords are used only for the current request and never persisted.

## Credit

Inspired by Shantanu Goel's MIT-licensed [Chavanni](https://github.com/shantanugoel/chavanni). The original code is MIT licensed; see the upstream repository for its license.
