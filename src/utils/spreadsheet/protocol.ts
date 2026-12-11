/** Data rows parsed per sheet; big workbooks preview their first rows only. */
export const PREVIEW_ROW_LIMIT = 500
export const PREVIEW_COLUMN_LIMIT = 64

const SPREADSHEET_EXTENSIONS = ['xlsx', 'xlsm', 'xls', 'ods', 'csv', 'tsv']

export type SpreadsheetFormat = 'workbook' | 'text'

export function getSpreadsheetFormat(
  fileName: string
): SpreadsheetFormat | null {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? ''
  if (!fileName.includes('.') || !SPREADSHEET_EXTENSIONS.includes(extension))
    return null
  return extension === 'csv' || extension === 'tsv' ? 'text' : 'workbook'
}

export function isSpreadsheetFile(fileName: string): boolean {
  return getSpreadsheetFormat(fileName) !== null
}

export interface SheetPreview {
  name: string
  /** Header row followed by up to PREVIEW_ROW_LIMIT data rows. */
  rows: string[][]
  hasMoreRows: boolean
  hasMoreColumns: boolean
}

export interface SpreadsheetParseRequest {
  buffer: ArrayBuffer
  format: SpreadsheetFormat
}

export type SpreadsheetParseResult =
  { ok: true; sheets: SheetPreview[] } | { ok: false; error: string }
