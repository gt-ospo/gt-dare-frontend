import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import type { DeletedFile } from '@/redux/types/files'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))

import reducer from '@/redux/fileSlice'
import { getDeletedFiles, restoreDeletedFiles } from './file'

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
  vi.useFakeTimers()
  request.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('restoring deleted sources', () => {
  it('keeps rows after a partial response until the deferred refresh', async () => {
    request.mockResolvedValue({ restored: 1 })
    const store = makeStore()
    const result = await store.dispatch(restoreDeletedFiles([1, 2]))
    expect(restoreDeletedFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      1, 2,
    ])
    expect(request).toHaveBeenCalledTimes(1)
    request.mockResolvedValue({ results: [] })
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/files/' })
    )
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/folders/' })
    )
  })

  it('keeps rows when a response is lost', async () => {
    request.mockRejectedValue(new Error('synthetic lost response'))
    const store = makeStore()
    const result = await store.dispatch(restoreDeletedFiles([1, 2]))
    expect(restoreDeletedFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      1, 2,
    ])
    expect(request).toHaveBeenCalledTimes(1)
    request.mockResolvedValue({ results: [] })
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/files/' })
    )
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/folders/' })
    )
  })

  it('compares distinct IDs and retains the confirmed success refreshes', async () => {
    request.mockImplementation(async ({ url }: { url: string }) => {
      if (url === 'api/files/restore/') return { restored: 1 }
      if (url === 'api/files/' || url === 'api/folders/') return { results: [] }
      throw new Error(`Unexpected synthetic request: ${url}`)
    })
    const store = makeStore()
    const result = await store.dispatch(restoreDeletedFiles([1, 1]))
    expect(restoreDeletedFiles.fulfilled.match(result)).toBe(true)
    expect(store.getState().files.deletedFiles.map((file) => file.id)).toEqual([
      2,
    ])
    await vi.advanceTimersByTimeAsync(100)
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/files/' })
    )
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/folders/' })
    )
  })
})
