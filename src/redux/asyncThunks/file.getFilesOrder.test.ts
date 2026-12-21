import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { FileStatus } from '@/utils/constants/file'
import { VectorDbSource } from '@/utils/constants/user'
import type { MyFile } from '@/redux/types/files'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))

import reducer, { setSelectedItems } from '@/redux/fileSlice'
import { checkJobStatuses, getFiles, getFolders } from './file'
import { attachChatFiles } from './conversation'

type Response = { results: MyFile[]; next?: string | null }
const makeFile = (id: number): MyFile => ({
  id,
  name: `${id}.txt`,
  user: 'synthetic',
  file: '',
  fileType: 'text/plain',
  size: 1,
  tags: [],
  status: FileStatus.PROCESSED,
  vectorDbSource: VectorDbSource.WEAVIATE,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
})
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const makeStore = () => {
  const store = configureStore({ reducer: { files: reducer } })
  store.dispatch(getFiles.pending('initial'))
  store.dispatch(
    getFiles.fulfilled({ results: [makeFile(1)], next: 'more' }, 'initial')
  )
  store.dispatch(setSelectedItems([1]))
  return store
}

beforeEach(() => {
  request.mockReset()
})

describe('overlapping source list reads', () => {
  const chatFile = { ...makeFile(2), status: FileStatus.STORED }
  const attached = () =>
    attachChatFiles.fulfilled(
      { files: [chatFile], selectedFileIds: [chatFile.id] },
      'chat-upload',
      { conversationId: 'chat', files: [] }
    )

  it('retries a stale Sources read that overlaps a completed chat upload', async () => {
    const stale = deferred<Response>()
    const current = [makeFile(1), chatFile]
    request
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce({ results: current })
    const store = makeStore()
    const loading = store.dispatch(getFiles())
    store.dispatch(attached())
    stale.resolve({ results: [makeFile(1)] })
    await loading
    expect(request).toHaveBeenCalledTimes(2)
    expect(store.getState().files.files).toEqual(current)
  })

  it('keeps a newer row when Sources sees the uploaded file before chat does', async () => {
    const store = makeStore()
    const current = [makeFile(1), { ...chatFile, name: 'renamed.txt' }]
    request.mockResolvedValueOnce({ results: current })
    await store.dispatch(getFiles())
    store.dispatch(attached())
    expect(store.getState().files.files).toEqual(current)
  })

  it('keeps newer successful data and pagination notice when an older read succeeds last', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles()),
      second = store.dispatch(getFiles())
    b.resolve({ results: [makeFile(2)], next: null })
    await second
    a.resolve({ results: [makeFile(3)], next: 'more' })
    const olderResult = await first
    expect(getFiles.fulfilled.match(olderResult)).toBe(true)
    expect((await first.unwrap()).results.map((file) => file.id)).toEqual([3])
    expect(store.getState().files.files.map((file) => file.id)).toEqual([2])
    expect(store.getState().files.filesHaveMorePages).toBe(false)
    expect(store.getState().files.selectedItems).toEqual([1])
    expect(store.getState().files.loading).toBe(false)
    expect(store.getState().files.error).toBeNull()
  })

  it('ignores older failure after newer success', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles()),
      second = store.dispatch(getFiles())
    b.resolve({ results: [makeFile(2)], next: null })
    await second
    a.reject(new Error('old failure'))
    await first
    expect(store.getState().files.files.map((file) => file.id)).toEqual([2])
    expect(store.getState().files.error).toBeNull()
    expect(store.getState().files.loading).toBe(false)
  })

  it('keeps the previous list and latest error if the newer read fails', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles()),
      second = store.dispatch(getFiles())
    b.reject(new Error('new failure'))
    await second
    a.resolve({ results: [makeFile(3)], next: null })
    await first
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1])
    expect(store.getState().files.filesHaveMorePages).toBe(true)
    expect(store.getState().files.error).toBe('new failure')
    expect(store.getState().files.loading).toBe(false)
  })

  it('keeps loading while the newer read is pending when the older read finishes', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles()),
      second = store.dispatch(getFiles())
    a.resolve({ results: [makeFile(3)], next: null })
    await first
    expect(store.getState().files.loading).toBe(true)
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1])
    b.resolve({ results: [makeFile(2)], next: null })
    await second
    expect(store.getState().files.loading).toBe(false)
    expect(store.getState().files.files.map((file) => file.id)).toEqual([2])
  })

  it('does not apply an older result after the latest read is aborted', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles()),
      second = store.dispatch(getFiles())
    second.abort()
    await second
    a.resolve({ results: [makeFile(3)], next: null })
    await first
    b.resolve({ results: [makeFile(4)], next: null })
    expect(store.getState().files.files.map((file) => file.id)).toEqual([1])
    expect(store.getState().files.filesHaveMorePages).toBe(true)
    expect(store.getState().files.loading).toBe(false)
  })

  it('leaves existing shared folder loading behavior unchanged', async () => {
    const a = deferred<Response>()
    request.mockReturnValueOnce(a.promise)
    const store = makeStore(),
      first = store.dispatch(getFiles())
    store.dispatch(getFolders.pending('folders'))
    store.dispatch(getFolders.fulfilled({ results: [] }, 'folders'))
    expect(store.getState().files.loading).toBe(false)
    a.resolve({ results: [makeFile(2)], next: null })
    await first
    expect(store.getState().files.files.map((file) => file.id)).toEqual([2])
  })
})

it('keeps a processing file available for a retry after a failed status request', async () => {
  const store = makeStore()
  store.dispatch(getFiles.pending('upload'))
  store.dispatch(
    getFiles.fulfilled(
      {
        results: [{ ...makeFile(1), status: FileStatus.PROCESSING }],
      },
      'upload'
    )
  )
  request
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce([
      { fileId: 1, statusCode: FileStatus.PROCESSED, jobStatus: 'finished' },
    ])
  await store.dispatch(checkJobStatuses([1]))
  expect(store.getState().files.files[0].status).toBe(FileStatus.PROCESSING)
  expect(store.getState().files.pollingLoading).toBe(false)
  await store.dispatch(checkJobStatuses([1]))
  expect(store.getState().files.files[0].status).toBe(FileStatus.PROCESSED)
})
