// Local-only CLI and regression-test PDF loader. Not imported by the web app.
import { join, sep } from 'node:path';
import type { Snapshot } from '../domain/model.ts';
import { MAX_STATEMENT_BYTES, parseStatement } from './statement-file-core.ts';
import type { ImportOptions } from './statements.ts';
export { MAX_STATEMENT_BYTES };
export async function parseStatementFile(
  data: Uint8Array,
  filename: string,
  password: string,
  state: Snapshot,
  options: ImportOptions,
) {
  return parseStatement(data, filename, password, state, options, async (bytes, pw) => {
    const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
    return pdf.getDocument({
      data: new Uint8Array(bytes),
      password: pw,
      isEvalSupported: false,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
      standardFontDataUrl: join(process.cwd(), 'node_modules/pdfjs-dist/standard_fonts') + sep,
      cMapUrl: join(process.cwd(), 'node_modules/pdfjs-dist/cmaps') + sep,
      cMapPacked: true,
    });
  });
}
