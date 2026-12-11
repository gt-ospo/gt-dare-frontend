import { read, utils } from 'xlsx'
import {
  PREVIEW_COLUMN_LIMIT,
  PREVIEW_ROW_LIMIT,
  type SheetPreview,
  type SpreadsheetFormat,
} from './protocol'

function decodeDelimitedText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0xff && bytes[1] === 0xfe)
    return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff)
    return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export function parseSpreadsheet(
  buffer: ArrayBuffer,
  format: SpreadsheetFormat
): SheetPreview[] {
  if (buffer.byteLength === 0 && format === 'text') return []
  // Read one extra data row to detect truncation even for CSV, which does not
  // report the full sheet extent when the parser stops early.
  const workbook = read(
    format === 'text' ? decodeDelimitedText(buffer) : buffer,
    {
      type: format === 'text' ? 'string' : 'array',
      sheetRows: PREVIEW_ROW_LIMIT + 2,
      raw: true,
    }
  )
  return workbook.SheetNames.flatMap((name, index) => {
    // Match GT-DARE’s existing preview: hidden worksheets stay hidden.
    if (workbook.Workbook?.Sheets?.[index]?.Hidden) return []
    const sheet = workbook.Sheets[name]
    if (!sheet['!ref']) {
      return [{ name, rows: [], hasMoreRows: false, hasMoreColumns: false }]
    }
    const range = utils.decode_range(sheet['!ref'])
    const extent = sheet['!fullref']
      ? utils.decode_range(sheet['!fullref'])
      : range
    const end = {
      r: Math.min(range.e.r, range.s.r + PREVIEW_ROW_LIMIT),
      c: Math.min(range.e.c, range.s.c + PREVIEW_COLUMN_LIMIT - 1),
    }
    const rows = utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      range: { s: range.s, e: end },
      raw: false,
      defval: '',
      blankrows: true,
    })
    return [
      {
        name,
        rows,
        hasMoreRows: extent.e.r > end.r,
        hasMoreColumns: extent.e.c > end.c,
      },
    ]
  })
}
