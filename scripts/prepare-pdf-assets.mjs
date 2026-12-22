// Serve matching PDF.js browser and worker modules directly from the same origin.
// Do not bundle PDF.js's prebuilt ESM runtime into Next.js webpack chunks.
import { cpSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve('node_modules/pdfjs-dist');
const { version } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const out = resolve('public/pdfjs', version);
mkdirSync(out, { recursive: true });
for (const name of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  cpSync(resolve(root, 'legacy/build', name), resolve(out, name));
}
for (const name of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(resolve(root, name), resolve(out, name), { recursive: true });
}
cpSync(resolve(root, 'LICENSE'), resolve(out, 'LICENSE'));
