import {
  ChartPie,
  ChartNoAxesCombined,
  RefreshCw,
  Landmark,
  Inbox,
  Bell,
  MessagesSquare,
  FileUp,
  GitCompareArrows,
  LayoutDashboard,
  ListOrdered,
  ReceiptText,
  ShieldCheck,
  UsersRound,
  Wallet,
} from 'lucide-react';

export const pages = {
  chat: {
    label: 'Ask Moniq',
    description: 'A little clarity for your money.',
    icon: MessagesSquare,
  },
  overview: {
    label: 'Dashboard',
    description: 'Track your household’s portfolio value and investment performance.',
    icon: LayoutDashboard,
  },
  holdings: {
    label: 'Investments',
    description: 'Review stocks, funds, gold bonds and other holdings across your accounts.',
    icon: Wallet,
  },
  allocation: {
    label: 'Asset allocation',
    description: 'See how your investments are distributed across asset classes.',
    icon: ChartPie,
  },
  performance: {
    label: 'Performance',
    description: 'Understand money-weighted returns from recorded cash flows and valuations.',
    icon: ChartNoAxesCombined,
  },
  prices: {
    label: 'Market prices',
    description: 'Refresh public closing prices and fund NAVs without sharing your portfolio.',
    icon: RefreshCw,
  },
  nps: {
    label: 'NPS',
    description: 'Track pension schemes, Tier I and Tier II balances, contributions and NAVs.',
    icon: ShieldCheck,
  },
  deposits: {
    label: 'Fixed deposits',
    description: 'Track deposit balances, interest rates and maturity dates.',
    icon: Landmark,
  },
  inbox: {
    label: 'Review inbox',
    description: 'Review and approve corporate actions before changing your ledger.',
    icon: Inbox,
  },
  alerts: {
    label: 'Alerts',
    description: 'Review maturities, stale data and pending corporate actions.',
    icon: Bell,
  },
  transactions: {
    label: 'Transactions',
    description: 'Review purchases, sales, contributions, redemptions and income.',
    icon: ListOrdered,
  },
  imports: {
    label: 'Import statements',
    description: 'Import CAS PDFs, broker tradebooks and depository statements.',
    icon: FileUp,
  },
  reconcile: {
    label: 'Reconcile balances',
    description: 'Compare statement-reported holdings with your transaction history.',
    icon: GitCompareArrows,
  },
  tax: {
    label: 'Gains & income',
    description: 'Review recorded income and realized FIFO gains by financial year.',
    icon: ReceiptText,
  },
  health: {
    label: 'Portfolio health',
    description: 'Identify missing prices, incomplete acquisition history and other issues.',
    icon: ShieldCheck,
  },
  settings: {
    label: 'Family & vault',
    description: 'Manage family members, encrypted backups and local portfolio data.',
    icon: UsersRound,
  },
} as const;

export type PageId = keyof typeof pages;
export const navigation: { section: string; items: PageId[] }[] = [
  { section: 'Your companion', items: ['chat'] },
  {
    section: 'Portfolio',
    items: ['overview', 'holdings', 'deposits', 'nps', 'allocation', 'performance'],
  },
  { section: 'Activity', items: ['inbox', 'transactions', 'imports', 'reconcile', 'prices'] },
  { section: 'Reports', items: ['alerts', 'tax', 'health'] },
  { section: 'Workspace', items: ['settings'] },
];

export function pageHref(page: PageId): string {
  return page === 'overview' ? '/' : `/${page}`;
}
export function pageForPath(pathname: string): PageId {
  return (
    (Object.keys(pages) as PageId[]).find(
      (page) =>
        pageHref(page) === pathname.replace(/\/$/, '') || (page === 'overview' && pathname === '/'),
    ) ?? 'overview'
  );
}
