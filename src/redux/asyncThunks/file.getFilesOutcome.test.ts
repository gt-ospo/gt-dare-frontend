import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import type { Middleware } from '@reduxjs/toolkit'
import type { MyFile } from '@/redux/types/files'
import { FileStatus } from '@/utils/constants/file'
import { VectorDbSource } from '@/utils/constants/user'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))
import reducer from '@/redux/fileSlice'
import {
  getFiles,
  isFilesRefreshCurrent,
  moveFilesToFolder,
  refreshFilesWithOutcome,
  trashFiles,
  uploadNewFile,
} from './file'

const file = (id: number): MyFile => ({
  id,
  name: `${id}.txt`,
  user: 'synthetic',
  file: '',
  fileType: 'text/plain',
  size: 1,
  tags: [],
  status: FileStatus.PROCESSED,
  vectorDbSource: VectorDbSource.WEAVIATE,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
})
type Response = { results: MyFile[]; next: string | null }
function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: Error) => void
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
    getFiles.fulfilled({ results: [file(1)], next: 'more' }, 'initial')
  )
  return store
}
beforeEach(() => {
  request.mockReset()
})

describe('observing whether a source refresh was applied', () => {
  it('reports applied for its own accepted response', async () => {
    request.mockResolvedValue({ results: [file(2)], next: null })
    const store = makeStore()
    expect((await store.dispatch(refreshFilesWithOutcome())).status).toBe(
      'applied'
    )
    expect(store.getState().files.files.map((f) => f.id)).toEqual([2])
    expect(store.getState().files.filesHaveMorePages).toBe(false)
  })
  it('reports not applied when a newer request supersedes it', async () => {
    const a = deferred<Response>(),
      b = deferred<Response>()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const store = makeStore(),
      older = store.dispatch(refreshFilesWithOutcome()),
      newer = store.dispatch(getFiles())
    b.resolve({ results: [file(2)], next: null })
    await newer
    a.resolve({ results: [file(3)], next: 'more' })
    expect((await older).status).toBe('not_applied')
    expect(store.getState().files.files.map((f) => f.id)).toEqual([2])
  })
  it('does not replace an upload completed after the read started', async () => {
    const a = deferred<Response>()
    request
      .mockReturnValueOnce(a.promise)
      .mockResolvedValueOnce({ results: [file(1), file(2)], next: 'more' })
    const store = makeStore(),
      refresh = store.dispatch(refreshFilesWithOutcome())
    store.dispatch(
      uploadNewFile.fulfilled([file(2)], 'upload', { files: [], tags: [] })
    )
    a.resolve({ results: [file(1)], next: null })
    expect((await refresh).status).toBe('applied')
    expect(store.getState().files.files.map((f) => f.id)).toEqual([1, 2])
    expect(store.getState().files.filesHaveMorePages).toBe(true)
  })
  it('does not resurrect a source trashed after the read started', async () => {
    const a = deferred<Response>()
    request
      .mockReturnValueOnce(a.promise)
      .mockResolvedValueOnce({ results: [], next: null })
    const store = makeStore(),
      refresh = store.dispatch(refreshFilesWithOutcome())
    store.dispatch(trashFiles.fulfilled([1], 'trash', [1]))
    a.resolve({ results: [file(1)], next: null })
    expect((await refresh).status).toBe('applied')
    expect(store.getState().files.files).toEqual([])
  })
  it('does not apply a read that predates an unconfirmed trash outcome', async () => {
    const a = deferred<Response>()
    request
      .mockReturnValueOnce(a.promise)
      .mockResolvedValueOnce({ results: [file(1)], next: 'more' })
    const store = makeStore(),
      refresh = store.dispatch(refreshFilesWithOutcome())
    store.dispatch(
      trashFiles.rejected(
        new Error('lost response'),
        'trash',
        [1],
        'unconfirmed'
      )
    )
    a.resolve({ results: [], next: null })
    expect((await refresh).status).toBe('applied')
    expect(store.getState().files.files.map((f) => f.id)).toEqual([1])
  })

  it('does not claim applied if a tracked mutation follows the reducer before the caller resumes', async () => {
    request.mockResolvedValue({ results: [file(1)], next: null })
    let armed = false
    const concurrentMutation: Middleware = (api) => (next) => (action) => {
      const result = next(action)
      if (armed && getFiles.fulfilled.match(action)) {
        armed = false
        api.dispatch(trashFiles.fulfilled([1], 'trash', [1]))
      }
      return result
    }
    const store = configureStore({
      reducer: { files: reducer },
      middleware: (defaults) => defaults().concat(concurrentMutation),
    })
    store.dispatch(getFiles.pending('initial'))
    store.dispatch(
      getFiles.fulfilled({ results: [file(1)], next: 'more' }, 'initial')
    )
    armed = true
    expect((await store.dispatch(refreshFilesWithOutcome())).status).toBe(
      'not_applied'
    )
    expect(store.getState().files.files).toEqual([])
  })

  it('rechecks the outcome after a newer failed read or tracked mutation', async () => {
    request.mockResolvedValueOnce({ results: [file(1)], next: null })
    const store = makeStore()
    const outcome = await store.dispatch(refreshFilesWithOutcome())
    expect(store.dispatch(isFilesRefreshCurrent(outcome))).toBe(true)
    request.mockRejectedValueOnce(new Error('later failure'))
    await store.dispatch(getFiles())
    expect(store.dispatch(isFilesRefreshCurrent(outcome))).toBe(false)
    request.mockResolvedValueOnce({ results: [file(1)], next: null })
    const next = await store.dispatch(refreshFilesWithOutcome())
    store.dispatch(trashFiles.fulfilled([1], 'trash', [1]))
    expect(store.dispatch(isFilesRefreshCurrent(next))).toBe(false)
  })

  it('does not accept a read started before a confirmed or unconfirmed move', async () => {
    for (const succeeded of [true, false]) {
      const a = deferred<Response>()
      request
        .mockReturnValueOnce(a.promise)
        .mockResolvedValueOnce({ results: [file(1)], next: 'more' })
      const store = makeStore(),
        refresh = store.dispatch(refreshFilesWithOutcome())
      const args = { fileIds: [1], folderId: 4 }
      if (succeeded)
        store.dispatch(moveFilesToFolder.fulfilled(args, 'move', args))
      else
        store.dispatch(
          moveFilesToFolder.rejected(
            new Error('lost response'),
            'move',
            args,
            'unconfirmed'
          )
        )
      a.resolve({ results: [file(2)], next: null })
      expect((await refresh).status).toBe('applied')
      expect(store.getState().files.files.map((f) => f.id)).toEqual([1])
    }
  })

  it('accepts a later read begun after a move completed', async () => {
    const store = makeStore(),
      args = { fileIds: [1], folderId: 4 }
    store.dispatch(moveFilesToFolder.fulfilled(args, 'move', args))
    request.mockResolvedValueOnce({ results: [file(2)], next: null })
    expect((await store.dispatch(refreshFilesWithOutcome())).status).toBe(
      'applied'
    )
    expect(store.getState().files.files.map((f) => f.id)).toEqual([2])
  })

  it('reports failure without losing the previous list', async () => {
    request.mockRejectedValue(new Error('synthetic failure'))
    const store = makeStore()
    expect((await store.dispatch(refreshFilesWithOutcome())).status).toBe(
      'failed'
    )
    expect(store.getState().files.files.map((f) => f.id)).toEqual([1])
  })
})
