import type { Holding } from '../../lib/domain/model.ts';
export type ChatTopic = 'nps' | 'overview' | 'allocation' | 'pnl' | 'health' | 'import' | 'help';
export function chatTopic(text: string): ChatTopic {
  if (/\bnps\b|national pension/i.test(text)) return 'nps';
  if (/upload|import|statement|\bcas\b|pdf/i.test(text)) return 'import';
  if (/profit|loss|p&l|pnl|return|gain/i.test(text)) return 'pnl';
  if (/allocat|divers|spread|asset|invested/i.test(text)) return 'allocation';
  if (/missing|health|stale|\bold\b|check|attention/i.test(text)) return 'health';
  if (/overview|summary|summari|portfolio|holdings|worth|own|money/i.test(text)) return 'overview';
  return 'help';
}
export function chatMetrics(holdings: Holding[]) {
  const priced = holdings.filter((h) => h.value !== null);
  const gainKnown = holdings.filter((h) => h.gain !== null && h.cost !== null);
  return {
    value: priced.length ? priced.reduce((sum, h) => sum + h.value!, 0) : null,
    gain: gainKnown.length ? gainKnown.reduce((sum, h) => sum + h.gain!, 0) : null,
    missingPrices: holdings.length - priced.length,
    missingCosts: holdings.filter((h) => h.cost === null).length,
    gainCoverage: gainKnown.length,
  };
}
