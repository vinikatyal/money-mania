// Explicit, offline migration of the original Next.js SQLite ledger, without modifying it.
import { DatabaseSync } from 'node:sqlite';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dumpLedgerDump } from '../lib/legacy/db.ts';
const output = process.argv[2];
if (!output) {
  console.error(
    'Usage: npm run export:local -- /path/to/ledger-backup.json [path/to/portfolio.sqlite]',
  );
  process.exit(1);
}
const source = resolve(process.argv[3] || 'data/portfolio.sqlite');
const db = new DatabaseSync(source, { readOnly: true });
try {
  writeFileSync(resolve(output), JSON.stringify(dumpLedgerDump(db), null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(
    'Legacy ledger exported. This temporary JSON contains sensitive unencrypted data; import it locally and store or remove it securely.',
  );
} finally {
  db.close();
}
