import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { FileStatus } from '@/utils/constants/file'
import { VectorDbSource } from '@/utils/constants/user'
import FileReprocessingDialog from './FileReprocessingDialog'

const state = vi.hoisted(() => ({
  files: {
    reprocessingRequests: { 1: { pending: false, error: '' } },
  },
}))
vi.mock('@/redux/hooks', () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: (select: (value: typeof state) => unknown) => select(state),
}))
vi.mock('@/hooks/useFeatureFlag', () => ({ useFeatureFlag: () => true }))
vi.mock('@/redux/asyncThunks/file', () => ({
  fetchVisionModels: vi.fn(),
  reprocessFile: vi.fn(),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: 'div',
  DialogContent: 'div',
  DialogDescription: 'p',
  DialogFooter: 'div',
  DialogHeader: 'div',
  DialogTitle: 'h2',
}))

it('offers a separate Granite upload when an old SPIN connection is missing', () => {
  state.files.reprocessingRequests[1].error =
    "This document's saved SPIN connection is unavailable. Legacy guidance."
  const html = renderToStaticMarkup(
    <FileReprocessingDialog
      file={{
        id: 1,
        user: 'owner',
        name: 'notes.txt',
        file: '',
        fileType: 'text/plain',
        size: 1,
        tags: [],
        status: FileStatus.PROCESSED,
        vectorDbSource: VectorDbSource.WEAVIATE,
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        embeddingModel: 'embeddinggemma-2',
      }}
      onClose={() => {}}
    />
  )
  expect(html).toContain('Basic reprocessing only')
  expect(html).toContain(
    'Contact support for help with the original connection.'
  )
  expect(html).toContain('a separate IBM Granite document')
  expect(html).not.toContain('Legacy guidance')
})
