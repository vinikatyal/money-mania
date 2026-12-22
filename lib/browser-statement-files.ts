// All document bytes stay in the browser. The reader, worker and fonts are local static assets.
import type { Snapshot } from './model.ts';
import type { ImportOptions } from './statements.ts';
import { parseStatement } from './statement-file-core.ts';
import pdfPackage from 'pdfjs-dist/package.json';

const assetRoot = `/pdfjs/${pdfPackage.version}/`;

export function parseBrowserStatement(
  data: Uint8Array,
  filename: string,
  password: string,
  state: Snapshot,
  options: ImportOptions,
) {
  return parseStatement(data, filename, password, state, options, async (bytes, pw) => {
    // pdfjs-dist is already built as an ES module with its own webpack runtime.
    // Native import avoids the nested runtime's Object.defineProperty error in Next.
    // The path is fixed to a versioned, same-origin asset; no statement data is sent.
    const modulePath = assetRoot + 'pdf.min.mjs';
    let pdf: typeof import('pdfjs-dist');
    try {
      pdf = await import(/* webpackIgnore: true */ modulePath);
    } catch {
      throw Error(
        'Could not load the local PDF reader. Reload MoneyMania and try importing again.',
      );
    }
    pdf.GlobalWorkerOptions.workerSrc = assetRoot + 'pdf.worker.min.mjs';
    return pdf.getDocument({
      data: new Uint8Array(bytes),
      password: pw,
      isEvalSupported: false,
      useSystemFonts: false,
      disableFontFace: true,
      stopAtErrors: true,
      enableXfa: false,
      useWasm: false,
      standardFontDataUrl: assetRoot + 'standard_fonts/',
      cMapUrl: assetRoot + 'cmaps/',
      wasmUrl: assetRoot + 'wasm/',
      iccUrl: assetRoot + 'iccs/',
      cMapPacked: true,
    });
  });
}
