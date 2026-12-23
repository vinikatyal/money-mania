import type { PDFDocumentLoadingTask } from 'pdfjs-dist';
import type { Snapshot } from '../domain/model.ts';
import {
  parseCasLines,
  parseDelimited,
  parseTradebook,
  type ImportOptions,
  type PdfTextRow,
  type Statement,
} from './statements.ts';
export const MAX_STATEMENT_BYTES = 8_000_000;
export async function parseStatement(
  data: Uint8Array,
  filename: string,
  password: string,
  state: Snapshot,
  options: ImportOptions,
  loadPdf: (data: Uint8Array, password: string) => Promise<PDFDocumentLoadingTask>,
): Promise<Statement> {
  if (!data.length || data.length > MAX_STATEMENT_BYTES)
    throw Error('Choose a statement no larger than 8 MB.');
  if (filename.toLowerCase().endsWith('.pdf')) {
    const task = await loadPdf(data, password);
    try {
      const doc = await task.promise;
      if (doc.numPages > 150)
        throw Error('PDF has more than 150 pages. Split the statement before importing.');
      const lines: string[] = [];
      const pages: PdfTextRow[][] = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p),
          text = await page.getTextContent();
        const groups: PdfTextRow[] = [];
        for (const item of text.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const [, , , , x, y] = item.transform;
          let g = groups.find((r) => Math.abs(r.y - y) < 2);
          if (!g) {
            g = { y, cells: [] };
            groups.push(g);
          }
          g.cells.push({ x, s: item.str.trim(), w: item.width });
        }
        groups.sort((a, b) => b.y - a.y);
        pages.push(groups);
        for (const g of groups)
          lines.push(
            g.cells
              .sort((a, b) => a.x - b.x)
              .map((c) => c.s)
              .join(' '),
          );
        if (lines.length > 30000) throw Error('Statement contains too many lines.');
        page.cleanup();
      }
      return parseCasLines(lines, state, options, pages);
    } catch (e) {
      if ((e as Error).name === 'PasswordException')
        throw Error(
          'Incorrect or missing CAS PDF password. Enter the statement password and try again.',
        );
      throw e;
    } finally {
      await task.destroy();
    }
  }
  if (filename.toLowerCase().endsWith('.xlsx')) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(data, { type: 'array', cellDates: true, dense: true, sheetRows: 5002 });
    if (wb.SheetNames.length > 20) throw Error('Workbook has too many sheets.');
    for (const n of wb.SheetNames) {
      const sheet = wb.Sheets[n];
      const ref = sheet['!fullref'] || sheet['!ref'];
      if (ref && XLSX.utils.decode_range(ref).e.r >= 5002)
        throw Error('Workbook has more than 5,000 data rows. Split the workbook before importing.');
    }
    const sheets = wb.SheetNames.map((n) =>
      XLSX.utils
        .sheet_to_json<unknown[]>(wb.Sheets[n], {
          header: 1,
          raw: true,
          defval: '',
          blankrows: false,
        })
        .map((r) => r.map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v)))),
    );
    return parseTradebook(sheets, state, options, filename);
  }
  if (!/\.(csv|dpc9|txt)$/i.test(filename))
    throw Error('Choose a PDF, XLSX, CSV, TXT or DPC9 statement.');
  return parseDelimited(new TextDecoder().decode(data), filename, state, options);
}
