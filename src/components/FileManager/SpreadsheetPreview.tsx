import { useEffect, useState } from 'react'

import { AlertCircle } from 'lucide-react'

import { cn } from '@/lib/utils'
import type {
  SheetPreview,
  SpreadsheetFormat,
  SpreadsheetParseResult,
} from '@/utils/spreadsheet/protocol'

interface SpreadsheetPreviewProps {
  blob: Blob
  format: SpreadsheetFormat
}

type PreviewState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; sheets: SheetPreview[] }

/** Read-only table preview of an Excel or CSV file, parsed off the main thread. */
const SpreadsheetPreview = ({ blob, format }: SpreadsheetPreviewProps) => {
  const [state, setState] = useState<PreviewState>({ status: 'loading' })
  const [activeSheet, setActiveSheet] = useState(0)

  useEffect(() => {
    let active = true
    let worker: Worker | undefined
    const read = async () => {
      setState({ status: 'loading' })
      try {
        const buffer = await blob.arrayBuffer()
        if (!active) return
        worker = new Worker(
          new URL(
            '../../utils/spreadsheet/spreadsheet.worker.ts',
            import.meta.url
          ),
          { type: 'module' }
        )
        worker.onmessage = (event: MessageEvent<SpreadsheetParseResult>) => {
          const result = event.data
          if (!active) return
          if (result.ok) {
            const firstWithData = result.sheets.findIndex(
              (sheet) => sheet.rows.length > 0
            )
            setActiveSheet(Math.max(firstWithData, 0))
            setState({ status: 'ready', sheets: result.sheets })
          } else {
            setState({ status: 'error', error: result.error })
          }
          worker?.terminate()
        }
        worker.onerror = () => {
          if (active)
            setState({
              status: 'error',
              error: 'The spreadsheet reader stopped.',
            })
          worker?.terminate()
        }
        worker.postMessage({ buffer, format }, [buffer])
      } catch {
        if (active)
          setState({
            status: 'error',
            error: 'The spreadsheet could not be read.',
          })
        worker?.terminate()
      }
    }
    void read()
    return () => {
      active = false
      worker?.terminate()
    }
  }, [blob, format])

  if (state.status === 'loading') {
    return (
      <div className='flex items-center justify-center py-12'>
        <div className='h-8 w-8 animate-spin rounded-full border-b-2 border-primary' />
        <span className='ml-3 text-muted-foreground'>Reading spreadsheet…</span>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className='flex items-center justify-center gap-2 py-12 text-muted-foreground'>
        <AlertCircle className='h-5 w-5' />
        <span>Couldn't preview this spreadsheet: {state.error}</span>
      </div>
    )
  }

  const sheet = state.sheets[activeSheet]
  const [header = [], ...body] = sheet?.rows ?? []
  const shownRows = body.length

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-2'>
      <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
        {state.sheets.length > 1 &&
          state.sheets.map((s, index) => (
            <button
              key={s.name}
              type='button'
              aria-pressed={index === activeSheet}
              onClick={() => setActiveSheet(index)}
              className={cn(
                'rounded-sm px-2 py-1 transition-colors',
                index === activeSheet
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted hover:bg-accent'
              )}
            >
              {s.name}
            </button>
          ))}
        <span>
          {sheet?.hasMoreRows ? 'First ' : ''}
          {shownRows.toLocaleString()} data {shownRows === 1 ? 'row' : 'rows'} ·{' '}
          {sheet?.hasMoreColumns ? 'first ' : ''}
          {header.length.toLocaleString()}{' '}
          {header.length === 1 ? 'column' : 'columns'}
        </span>
      </div>

      {header.length === 0 ? (
        <p className='py-12 text-center text-muted-foreground'>
          This sheet is empty.
        </p>
      ) : (
        <div className='min-h-0 flex-1 overflow-auto rounded-md border border-border'>
          <table className='w-max min-w-full border-collapse text-xs'>
            <thead className='sticky top-0 z-10 bg-muted'>
              <tr>
                <th className='border-b border-border px-2 py-1.5 text-right font-medium text-muted-foreground'>
                  #
                </th>
                {header.map((cell, index) => (
                  <th
                    key={index}
                    className='border-b border-border px-3 py-1.5 text-left font-medium whitespace-nowrap text-foreground'
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((row, rowIndex) => (
                <tr key={rowIndex} className='odd:bg-card even:bg-background'>
                  <td className='px-2 py-1 text-right text-muted-foreground tabular-nums'>
                    {rowIndex + 1}
                  </td>
                  {header.map((_, cellIndex) => (
                    <td
                      key={cellIndex}
                      className='px-3 py-1 whitespace-nowrap text-foreground tabular-nums'
                    >
                      {row[cellIndex]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default SpreadsheetPreview
