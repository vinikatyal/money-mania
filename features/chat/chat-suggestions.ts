import { Layers3, TrendingUp, ChartPie } from 'lucide-react';
export const suggestions = [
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
