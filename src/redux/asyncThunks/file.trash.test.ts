import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { FileStatus } from '@/utils/constants/file'
import { VectorDbSource } from '@/utils/constants/user'
import type { MyFile } from '@/redux/types/files'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))

import reducer, { setSelectedItems } from '@/redux/fileSlice'
import { deleteFolderWithFiles, getFiles, trashFiles } from './file'

const files: MyFile[] = [1, 2].map((id) => ({
  id,
  name: `${id}.txt`,
  user: 'synthetic-user',
  file: '',
  fileType: 'text/plain',
  size: 1,
  tags: [],
  status: FileStatus.PROCESSED,
  vectorDbSource: VectorDbSource.WEAVIATE,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}))

const makeStore = () => {
  const store = configureStore({ reducer: { files: reducer } })
  store.dispatch(getFiles.pending('initial'))
  store.dispatch(
    getFiles.fulfilled({ results: files, next: 'more' }, 'initial')
  )
  store.dispatch(setSelectedItems([1, 2]))
  return store
}

beforeEach(() => {
  request.mockReset()
  request.mockImplementation(async ({ url }: { url: string }) => {
    if (url === 'api/files/deleted/' || url === 'api/folders/')
      return { results: [] }
    throw new Error(`Unexpected synthetic request: ${url}`)
  })
})

describe('moving sources to Recently deleted', () => {
  it('removes only confirmed full moves and retains pagination metadata', async () => {
    request.mockImplementation(async ({ url }: { url: string }) => {
      if (url === 'api/files/trash/') return { deleted: 2 }
      if (url === 'api/files/deleted/') return { results: [] }
      throw new Error(`Unexpected synthetic request: ${url}`)
    })
    const store = makeStore()
    const result = await store.dispatch(trashFiles([1, 2]))
    expect(trashFiles.fulfilled.match(result)).toBe(true)
    expect(store.getState().files.files).toEqual([])
    expect(store.getState().files.selectedItems).toEqual([])
    expect(store.getState().files.filesHaveMorePages).toBe(true)
  })

  it('treats a partial count as uncertain without removing rows or selections', async () => {
    request.mockResolvedValue({ deleted: 1 })
    const store = makeStore()
    const result = await store.dispatch(trashFiles([1, 2]))
    expect(trashFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1, 2])
    expect(store.getState().files.selectedItems).toEqual([1, 2])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('compares the returned count to distinct requested IDs', async () => {
    request.mockImplementation(async ({ url }: { url: string }) => {
      if (url === 'api/files/trash/') return { deleted: 1 }
      if (url === 'api/files/deleted/') return { results: [] }
      throw new Error(`Unexpected synthetic request: ${url}`)
    })
    const store = makeStore()
    const result = await store.dispatch(trashFiles([1, 1]))
    expect(trashFiles.fulfilled.match(result)).toBe(true)
    expect(store.getState().files.files.map((file) => file.id)).toEqual([2])
    expect(store.getState().files.selectedItems).toEqual([2])
  })

  it('retains rows and selections when the server response is lost', async () => {
    request.mockRejectedValue(new Error('synthetic lost response'))
    const store = makeStore()
    const result = await store.dispatch(trashFiles([1, 2]))
    expect(trashFiles.rejected.match(result)).toBe(true)
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1, 2])
    expect(store.getState().files.selectedItems).toEqual([1, 2])
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('does not delete the folder when moving its files was only partial', async () => {
    request.mockResolvedValue({ deleted: 1 })
    const store = makeStore()
    const result = await store.dispatch(
      deleteFolderWithFiles({ folderId: 3, fileIds: [1, 2] })
    )
    expect(deleteFolderWithFiles.rejected.match(result)).toBe(true)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalledWith(
      expect.objectContaining({ url: 'api/folders/3/' })
    )
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1, 2])
  })
})
