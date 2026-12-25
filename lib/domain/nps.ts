import { keyOf, type Holding, type Snapshot } from './model.ts';

export const npsClasses = {
  E: 'Equity',
  C: 'Corporate bonds',
  G: 'Government securities',
  A: 'Alternative assets',
  OTHER: 'Composite / other / unclassified',
} as const;
export type NpsScheme = {
  member: string;
  account: string;
  kind: 'nps';
  symbol: string;
  name: string;
  tier: 'I' | 'II' | 'unspecified';
  fundManager: string;
  assetClass: keyof typeof npsClasses;
};
export function validateNpsScheme(raw: unknown): NpsScheme {
  const s = raw as NpsScheme;
  const text = (v: unknown, max: number) => typeof v === 'string' && !!v.trim() && v.length <= max;
  if (
    !s ||
    s.kind !== 'nps' ||
    !text(s.member, 80) ||
    !text(s.account, 200) ||
    !text(s.symbol, 80) ||
    !text(s.name, 200) ||
    !['I', 'II', 'unspecified'].includes(s.tier) ||
    typeof s.fundManager !== 'string' ||
    s.fundManager.length > 200 ||
    !Object.hasOwn(npsClasses, s.assetClass)
  )
    throw Error('Enter valid NPS owner, account, scheme, tier and asset class.');
  return {
    member: s.member,
    account: s.account.trim(),
    kind: 'nps',
    symbol: s.symbol.trim().toUpperCase(),
    name: s.name.trim(),
    tier: s.tier,
    fundManager: s.fundManager.trim(),
    assetClass: s.assetClass,
  };
}
export function validateNpsSchemes(raw: unknown): asserts raw is NpsScheme[] {
  if (!Array.isArray(raw)) throw Error('Invalid NPS schemes.');
  const schemes = raw.map(validateNpsScheme);
  if (new Set(schemes.map(keyOf)).size !== schemes.length) throw Error('Duplicate NPS schemes.');
  for (const s of schemes)
    for (const other of schemes) {
      if (s.symbol !== other.symbol) continue;
      if (
        (s.tier !== 'unspecified' && other.tier !== 'unspecified' && s.tier !== other.tier) ||
        (s.fundManager &&
          other.fundManager &&
          s.fundManager.toUpperCase() !== other.fundManager.toUpperCase()) ||
        (s.assetClass !== 'OTHER' &&
          other.assetClass !== 'OTHER' &&
          s.assetClass !== other.assetClass)
      )
        throw Error(
          'Use a distinct scheme identifier for each pension fund manager, tier and scheme variant; NAVs are shared by identifier.',
        );
    }
}
/** Discover older NPS records without guessing their tier or pension fund manager. */
export function npsSchemes(state: Snapshot): NpsScheme[] {
  const schemes = new Map((state.finance?.npsSchemes ?? []).map((s) => [keyOf(s), s]));
  for (const row of [...state.entries, ...state.balances]) {
    if (row.kind !== 'nps' || schemes.has(keyOf(row))) continue;
    schemes.set(keyOf(row), {
      member: row.member,
      account: row.account,
      kind: 'nps',
      symbol: row.symbol,
      name: row.name || row.symbol,
      tier: 'unspecified',
      fundManager: '',
      assetClass: 'OTHER',
    });
  }
  return [...schemes.values()];
}
export function npsValue(holdings: Holding[]) {
  const priced = holdings.filter((h) => h.value !== null);
  return {
    value: !holdings.length
      ? 0
      : !priced.length
        ? null
        : priced.reduce((sum, h) => sum + h.value!, 0),
    missing: holdings.length - priced.length,
  };
}
