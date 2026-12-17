import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import type { DeletedFile } from '@/redux/types/files'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))

import reducer from '@/redux/fileSlice'
import { getDeletedFiles, purgeDeletedFiles } from './file'

const files: DeletedFile[] = [1, 2].map((id) => ({
  id,
  name: `${id}.txt`,
  fileType: 'text/plain',
  size: 1,
  deletedAt: '2026-01-01T00:00:00Z',
}))

const makeStore = () => {
  const store = configureStore({ reducer: { files: reducer } })
  store.dispatch(getDeletedFiles.fulfilled(files, 'initial'))
  return store
}

beforeEach(() => {
  request.mockReset()
})

describe('permanently deleting listed sources', () => {
  it('removes requested rows only when the count matches', async () => {
    request.mockResolvedValue({ deleted: 2 })
    const store = makeStore()
    const result = await store.dispatch(purgeDeletedFiles([1, 2]))
    expect(purgeDeletedFiles.fulfilled.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles).toEqual([])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it.each([
    { label: 'partial', response: { deleted: 1 } },
    { label: 'zero', response: { deleted: 0 } },
    { label: 'missing count', response: {} },
    { label: 'null body', response: null },
    { label: 'numeric string', response: { deleted: '2' } },
    { label: 'negative', response: { deleted: -1 } },
    { label: 'fraction', response: { deleted: 1.5 } },
    { label: 'overcount', response: { deleted: 3 } },
    { label: 'boolean', response: { deleted: true } },
  ])(
    'keeps all rows after an unconfirmed $label response',
    async ({ response }) => {
      request.mockResolvedValue(response)
      const store = makeStore()
      const result = await store.dispatch(purgeDeletedFiles([1, 2]))
      expect(purgeDeletedFiles.rejected.match(result)).toBe(true)
      expect(
        store.getState().files.deletedFiles.map((file) => file.id)
      ).toEqual([1, 2])
      expect(request).toHaveBeenCalledTimes(1)
    }
  )

  it('keeps all rows after a lost response without retrying', async () => {
    request.mockRejectedValue(new Error('synthetic lost response'))
    const store = makeStore()
    const result = await store.dispatch(purgeDeletedFiles([1, 2]))
    expect(purgeDeletedFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      1, 2,
    ])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('compares distinct IDs without silently sending another request', async () => {
    request.mockResolvedValue({ deleted: 1 })
    const store = makeStore()
    const result = await store.dispatch(purgeDeletedFiles([1, 1]))
    expect(purgeDeletedFiles.fulfilled.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      2,
    ])
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ data: { fileIds: [1, 1] } })
    )
  })

  it('does not report a successful empty operation', async () => {
    request.mockResolvedValue({ deleted: 0 })
    const store = makeStore()
    const result = await store.dispatch(purgeDeletedFiles([]))
    expect(purgeDeletedFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      1, 2,
    ])
    expect(request).not.toHaveBeenCalled()
  })
})
