// Serve the PDF worker and standard font resources from this app, not a CDN.
import { cpSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve('node_modules/pdfjs-dist'),
  out = resolve('public/pdfjs');
mkdirSync(out, { recursive: true });
cpSync(resolve(root, 'build/pdf.worker.min.mjs'), resolve(out, 'pdf.worker.min.mjs'));
for (const name of ['cmaps', 'standard_fonts'])
  cpSync(resolve(root, name), resolve(out, name), { recursive: true });
