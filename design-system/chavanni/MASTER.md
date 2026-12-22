# MoneyMania design system

UI/UX Pro Max financial-dashboard guidance adapted to the user's reference, Customer.io's public Pluma product design language. The visual identity and layout are original to MoneyMania, not a replica of Customer.io's interface.

- **Typography:** native system sans-serif (-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial); tabular numerals for money, percentages and quantities. No commercial Saans font files.
- **Palette:** light ivory-gray canvas `#f7f8f5`, white cards, evergreen text `#183a37`, brand `#174c43`, soft green navigation `#f4f7f1`, subtle `#dbe4dc` borders. Positive and negative amounts also use signs and labels. Dark mode uses the corresponding forest surface tokens.
- **Layout:** persistent navigation rail, compact top bar, account filters, prominent dark evergreen portfolio chart, three financial summary cards, holdings and allocation panels, consistent whitespace and card borders.
- **Tables:** right-align numbers, use readable headers, horizontal scrolling at narrow widths, named statuses and clear empty states.
- **Charts:** historical value chart with detailed values, keyboard navigation and equivalent tabular data; labelled proportional allocation bar.
- **Forms:** visible labels, 44px inputs, accessible focus rings, useful error messages, explicit import preview and confirmation. Never infer a transaction from a balance-only statement.
- **Responsive:** adapt multicolumn grids and navigation to narrow viewports; honor reduced motion.

The authoritative implementation is `app/globals.css` and shared components in `app/components/`.
