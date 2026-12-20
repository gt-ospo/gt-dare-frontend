import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import ExportWorkflowDialog from './ExportWorkflowDialog'
import { triggerBrowserDownload } from '../Artifacts/download/fileDownload'

vi.mock('../ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? children : null,
  DialogContent: 'div',
  DialogDescription: 'p',
  DialogFooter: 'footer',
  DialogHeader: 'header',
  DialogTitle: 'h2',
}))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('shows the actual name and avoids promising a successful disk write', () => {
  const render = (filename: string) =>
    renderToStaticMarkup(
      <ExportWorkflowDialog filename={filename} onClose={() => {}} />
    )
  expect(render('')).toBe('')
  for (const name of ['workshop.json', 'fallback.dare.json']) {
    const markup = render(name)
    expect(markup).toContain(name)
    expect(markup).toContain('download requested')
    expect(markup).not.toMatch(/has been downloaded|workflow exported/i)
  }
})

it('lets the browser start before releasing the URL and removes the link', () => {
  vi.useFakeTimers()
  const blob = new Blob(['{}'], { type: 'application/json' })
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:qa')
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const link = { download: '', href: '', click: vi.fn() }
  const body = { appendChild: vi.fn(), removeChild: vi.fn() }
  vi.stubGlobal('document', { createElement: () => link, body })
  triggerBrowserDownload(blob, 'workshop.json')
  expect(create).toHaveBeenCalledWith(blob)
  expect(link).toMatchObject({ href: 'blob:qa', download: 'workshop.json' })
  expect(link.click).toHaveBeenCalledOnce()
  expect(body.removeChild).toHaveBeenCalledWith(link)
  expect(revoke).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(revoke).toHaveBeenCalledWith('blob:qa')
})
