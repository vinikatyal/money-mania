// All document bytes stay in the browser. The worker and fonts are local static assets.
import type { Snapshot } from './model.ts';
import type { ImportOptions } from './statements.ts';
import { parseStatement } from './statement-file-core.ts';
export function parseBrowserStatement(
  data: Uint8Array,
  filename: string,
  password: string,
  state: Snapshot,
  options: ImportOptions,
) {
  return parseStatement(data, filename, password, state, options, async (bytes, pw) => {
    const pdf = await import('pdfjs-dist/build/pdf.mjs');
    pdf.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    return pdf.getDocument({
      data: new Uint8Array(bytes),
      password: pw,
      isEvalSupported: false,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
      enableXfa: false,
      useWasm: false,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      cMapUrl: '/pdfjs/cmaps/',
      cMapPacked: true,
    });
  });
}
