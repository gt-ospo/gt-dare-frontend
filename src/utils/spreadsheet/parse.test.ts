import { describe, expect, it } from 'vitest'
import { utils, write } from 'xlsx'
import { parseSpreadsheet } from './parse'
import {
  getSpreadsheetFormat,
  PREVIEW_ROW_LIMIT,
  PREVIEW_COLUMN_LIMIT,
} from './protocol'

function csv(text: string) {
  return new TextEncoder().encode(text).buffer
}

describe('spreadsheet preview', () => {
  it('keeps UTF-8, quoted commas, newlines, empty rows and leading zeroes in CSV', () => {
    const [sheet] = parseSpreadsheet(
      csv('Name,Code\n"München, DE",0012\n,\n"two\nlines",0001'),
      'text'
    )
    expect(sheet.rows).toEqual([
      ['Name', 'Code'],
      ['München, DE', '0012'],
      ['', ''],
      ['two\nlines', '0001'],
    ])
  })

  it('renders an empty CSV without an invented header', () => {
    expect(parseSpreadsheet(csv(''), 'text')).toEqual([])
  })

  it('reads UTF-16 and legacy Windows text without losing characters', () => {
    const utf16 = new Uint8Array([255, 254, 78, 0, 10, 0, 169, 3])
    expect(parseSpreadsheet(utf16.buffer, 'text')[0].rows).toEqual([
      ['N'],
      ['Ω'],
    ])
    const ansi = new Uint8Array([78, 10, 99, 97, 102, 233])
    expect(parseSpreadsheet(ansi.buffer, 'text')[0].rows).toEqual([
      ['N'],
      ['café'],
    ])
  })

  it('distinguishes exactly 500 CSV data rows from a truncated CSV', () => {
    const lines = [
      'Header',
      ...Array.from({ length: PREVIEW_ROW_LIMIT }, (_, i) => String(i)),
    ]
    const [exact] = parseSpreadsheet(csv(lines.join('\n')), 'text')
    const [truncated] = parseSpreadsheet(
      csv([...lines, 'additional row'].join('\n')),
      'text'
    )
    expect(exact.rows).toHaveLength(PREVIEW_ROW_LIMIT + 1)
    expect(exact.hasMoreRows).toBe(false)
    expect(truncated.rows).toEqual(exact.rows)
    expect(truncated.hasMoreRows).toBe(true)
  })

  it('reports truncation when the text starts with many blank rows', () => {
    const [sheet] = parseSpreadsheet(
      csv('\n'.repeat(600) + 'Header\nValue'),
      'text'
    )
    expect(sheet.hasMoreRows).toBe(true)
  })

  it('limits wide sheets, preserves visible sheets and formatted values, and skips hidden sheets', () => {
    const book = utils.book_new()
    utils.book_append_sheet(
      book,
      utils.aoa_to_sheet([
        Array.from({ length: 100 }, (_, i) => 'Column ' + i),
      ]),
      'Wide'
    )
    const formatted = utils.aoa_to_sheet([['Amount'], [1200.5]])
    formatted.A2.z = '#,##0.00'
    utils.book_append_sheet(book, formatted, 'Amounts')
    utils.book_append_sheet(book, utils.aoa_to_sheet([]), 'Empty')
    utils.book_append_sheet(book, utils.aoa_to_sheet([['Hidden']]), 'Hidden')
    utils.book_set_sheet_visibility(book, 'Hidden', 1)
    const [wide, amounts, empty, ...rest] = parseSpreadsheet(
      write(book, { type: 'array', bookType: 'xlsx' }),
      'workbook'
    )
    expect(wide.hasMoreColumns).toBe(true)
    expect(wide.rows[0]).toHaveLength(PREVIEW_COLUMN_LIMIT)
    expect(amounts.rows).toEqual([['Amount'], ['1,200.50']])
    expect(empty.rows).toEqual([])
    expect(rest).toEqual([])
  })

  it('selects spreadsheet extensions and leaves other file types in the existing viewer', () => {
    expect(getSpreadsheetFormat('Report.XLSX')).toBe('workbook')
    expect(getSpreadsheetFormat('table.csv')).toBe('text')
    expect(getSpreadsheetFormat('table.csv.pdf')).toBeNull()
  })
})
