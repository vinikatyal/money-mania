# MoneyMania design system

Original portfolio workspace inspired by the balance-first hierarchy and rounded, soft-color surfaces of Design Sea's Mintday case study (https://designsea.agency/work/mintday). No third-party artwork, source code, screens or branding are reproduced.

- **Typography:** Inter when locally available, then native system sans-serif. Tabular numerals for all financial values. Large portfolio balance (28–42px), medium figures (22–30px), 18px panel headings, readable 12–14px labels.
- **Palette:** warm off-white canvas, deep forest-ink text, white work surfaces. Mint balance (#c8eba1), sky invested cost (#dceafb), peach unrealized P&L (#fce2d3), neutral realized gains (#efeadf). Signs and labels distinguish positive and negative amounts independently of color. Coordinated dark-mode tokens.
- **Layout:** at desktop, four balance/summary cards above a two-column performance and asset-allocation area; holdings and data-health cards below. Adaptive 2-column and single-column layouts keep numbers readable on smaller screens. A white navigation rail and compact controls provide a quiet frame.
- **Panel spacing:** 23px on desktop, 19px at medium widths and 17px on mobile; matched child gutters, rounded corners, and inner table scrolling.
- **Vault:** a standalone access screen with a clear return-to-demo action, readable recovery warning, visible labels, password visibility control, and 50px fields. No dashboard navigation until unlocked. All financial data stays encrypted in the local browser.
- **Forms and accessibility:** touch-friendly controls, visible keyboard focus, status feedback, readable error messages, explicit import preview and acknowledgement. Respect reduced motion. No external fonts or image requests.
- **Charts:** actual recorded valuations, keyboard navigation and equivalent tabular data; allocation uses labelled proportional bars rather than color alone.

Shared base styles live in app/globals.css, design tokens and responsive redesign in app/moneymania-theme.css, and components in app/components.
