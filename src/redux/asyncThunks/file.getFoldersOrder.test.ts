import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))
import reducer from '@/redux/fileSlice'
import {
  createFolder,
  uploadFolder,
  getFolders,
  restoreDeletedFiles,
  refreshFoldersWithOutcome,
  isFoldersRefreshCurrent,
} from './file'

function deferred() {
  let resolve!: (value: unknown) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<unknown>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
const folder = (id: number) => ({ id, name: `Folder ${id}`, files: [] })
const store = () => configureStore({ reducer: { files: reducer } })
beforeEach(() => {
  vi.useFakeTimers()
  request.mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})
describe('folder refresh ordering', () => {
  it('keeps completed batches after a partial folder upload and allows a fresh read', async () => {
    const s = store()
    const files = Array.from(
      { length: 101 },
      (_, i) => new File(['sample'], `note-${i}.txt`)
    )
    const saved = files
      .slice(0, 100)
      .map((file, id) => ({ id, name: file.name }))
    request
      .mockResolvedValueOnce(folder(7))
      .mockResolvedValueOnce(saved)
      .mockRejectedValueOnce(new Error('Batch refused'))
    const result = await s.dispatch(
      uploadFolder({ files, folderName: 'Folder 7' })
    )
    expect(uploadFolder.rejected.match(result)).toBe(true)
    expect(result.payload).toEqual({
      folderName: 'Folder 7',
      reason: 'Batch refused',
      uploaded: 100,
      total: 101,
    })
    expect(request).toHaveBeenCalledTimes(3)
    expect(request.mock.calls[1][0].data.get('folder_id')).toBe('7')
    expect(request.mock.calls[2][0].data.getAll('files')).toHaveLength(1)
    expect(s.getState().files.folderMutationRequests).toEqual({})
    request.mockResolvedValueOnce({ results: [{ ...folder(7), files: saved }] })
    const outcome = await s.dispatch(refreshFoldersWithOutcome())
    expect(s.dispatch(isFoldersRefreshCurrent(outcome))).toBe(true)
    expect(s.getState().files.folders[0].files).toHaveLength(100)
  })
  it('removes a newly created empty folder after the first batch fails', async () => {
    const s = store()
    request
      .mockResolvedValueOnce(folder(4))
      .mockRejectedValueOnce(new Error('Upload failed'))
      .mockResolvedValueOnce(undefined)
    const result = await s.dispatch(
      uploadFolder({
        files: [new File(['sample'], 'note.txt')],
        folderName: 'Folder 4',
      })
    )
    expect(result.payload).toMatchObject({
      uploaded: 0,
      total: 1,
      reason: 'Upload failed',
    })
    expect(request.mock.calls[2][0]).toMatchObject({
      url: 'api/folders/4/',
      method: 'DELETE',
    })
    expect(s.getState().files.folderMutationRequests).toEqual({})
  })
  it('keeps the latest read and ignores a delayed earlier success', async () => {
    const a = deferred(),
      b = deferred()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const s = store(),
      old = s.dispatch(getFolders()),
      latest = s.dispatch(refreshFoldersWithOutcome())
    b.resolve({ results: [folder(2)], next: 'more' })
    const outcome = await latest
    a.resolve({ results: [folder(1)] })
    await old
    expect(s.getState().files.folders.map((f) => f.id)).toEqual([2])
    expect(outcome.status).toBe('applied')
    expect(s.dispatch(isFoldersRefreshCurrent(outcome))).toBe(true)
  })
  it('reports an earlier completed read as not applied after a later read fails', async () => {
    const a = deferred(),
      b = deferred()
    request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const s = store(),
      old = s.dispatch(refreshFoldersWithOutcome()),
      latest = s.dispatch(getFolders())
    b.reject(new Error('latest failed'))
    await latest
    a.resolve({ results: [folder(1)] })
    expect((await old).status).toBe('not_applied')
    expect(s.getState().files.folders).toEqual([])
    expect(s.getState().files.error).toBe('latest failed')
  })
  it.each([
    'createFolder',
    'deleteFolder',
    'updateFolder',
    'moveFilesToFolder',
    'removeFileFromFolder',
    'uploadFolder',
    'trashFiles',
    'restoreDeletedFiles',
  ])('discards a read started before %s begins', async (name) => {
    const a = deferred()
    request.mockReturnValueOnce(a.promise)
    const s = store(),
      read = s.dispatch(refreshFoldersWithOutcome())
    s.dispatch({
      type: `files/${name}/pending`,
      meta: { requestId: 'mutation' },
    })
    a.resolve({ results: [folder(1)] })
    // A pending mutation blocks retries until the one-second read budget expires.
    await vi.advanceTimersByTimeAsync(1000)
    expect((await read).status).toBe('failed')
    expect(s.getState().files.foldersRefreshFailed).toBe(true)
    expect(s.getState().files.folders).toEqual([])
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('automatically recovers a timed-out read when a slow create completes', async () => {
    const create = deferred()
    request
      .mockReturnValueOnce(create.promise)
      .mockResolvedValueOnce({ results: [folder(1), folder(2)] })
    const s = store()
    const mutation = s.dispatch(createFolder('Folder 2'))
    const read = s.dispatch(refreshFoldersWithOutcome())
    await vi.advanceTimersByTimeAsync(1000)
    expect((await read).status).toBe('failed')
    expect(request).toHaveBeenCalledTimes(1)
    create.resolve(folder(2))
    await mutation.unwrap()
    await vi.advanceTimersByTimeAsync(0)
    expect(request).toHaveBeenCalledTimes(2)
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ url: 'api/folders/', method: 'GET' })
    )
    expect(s.getState().files.folders.map((f) => f.id)).toEqual([1, 2])
    expect(s.getState().files.foldersRefreshFailed).toBe(false)
  })
  it('waits for the mutation to settle before reading the folder list', async () => {
    const a = deferred()
    request.mockReturnValueOnce(a.promise)
    const s = store()
    s.dispatch({
      type: 'files/createFolder/pending',
      meta: { requestId: 'mutation' },
    })
    const read = s.dispatch(refreshFoldersWithOutcome())
    await vi.advanceTimersByTimeAsync(100)
    expect(request).not.toHaveBeenCalled()
    s.dispatch({
      type: 'files/createFolder/fulfilled',
      meta: { requestId: 'mutation' },
      payload: folder(2),
    })
    await vi.advanceTimersByTimeAsync(100)
    expect(request).toHaveBeenCalledTimes(1)
    a.resolve({ results: [folder(1), folder(2)] })
    expect((await read).status).toBe('applied')
    expect(s.getState().files.folders.map((f) => f.id)).toEqual([1, 2])
  })
  it('invalidates an applied result when another mutation starts or another refresh starts', async () => {
    request.mockResolvedValueOnce({ results: [folder(1)] })
    const s = store(),
      result = await s.dispatch(refreshFoldersWithOutcome())
    expect(s.dispatch(isFoldersRefreshCurrent(result))).toBe(true)
    s.dispatch({
      type: 'files/removeFileFromFolder/pending',
      meta: { requestId: 'mutation' },
    })
    expect(s.dispatch(isFoldersRefreshCurrent(result))).toBe(false)
  })
  it('keeps the existing post-restore folder refresh and applies its result', async () => {
    request.mockImplementation(async ({ url }) => {
      if (url === 'api/files/restore/') return { restored: 1 }
      if (url === 'api/files/') return { results: [] }
      if (url === 'api/folders/') return { results: [folder(7)], next: null }
      throw new Error(`Unexpected request ${url}`)
    })
    const s = store()
    const result = await s.dispatch(restoreDeletedFiles([1]))
    expect(restoreDeletedFiles.fulfilled.match(result)).toBe(true)
    await vi.advanceTimersByTimeAsync(100)
    expect(s.getState().files.folders.map((f) => f.id)).toEqual([7])
    expect(Object.keys(s.getState().files.folderMutationRequests)).toEqual([])
  })
  it('retries an in-flight read invalidated by a rejected mutation', async () => {
    const a = deferred()
    request.mockReturnValueOnce(a.promise)
    const s = store()
    request.mockResolvedValueOnce({ results: [folder(2)] })
    const read = s.dispatch(refreshFoldersWithOutcome())
    s.dispatch({
      type: 'files/moveFilesToFolder/pending',
      meta: { requestId: 'mutation' },
    })
    s.dispatch({
      type: 'files/moveFilesToFolder/rejected',
      meta: { requestId: 'mutation' },
      payload: 'unknown outcome',
    })
    a.resolve({ results: [folder(1)] })
    expect((await read).status).toBe('applied')
    expect(request).toHaveBeenCalledTimes(2)
    expect(s.getState().files.folders.map((f) => f.id)).toEqual([2])
  })

  it.each([
    [0, 1],
    [1, 0],
  ])(
    'preserves the newest folder refresh when overlapping restores complete %i then %i',
    async (first, second) => {
      const restores = [deferred(), deferred()],
        reads = [deferred(), deferred()]
      let restoreIndex = 0,
        readIndex = 0
      request.mockImplementation(({ url }) => {
        if (url === 'api/files/restore/')
          return restores[restoreIndex++].promise
        if (url === 'api/files/') return Promise.resolve({ results: [] })
        if (url === 'api/folders/') return reads[readIndex++].promise
        throw new Error(`Unexpected request ${url}`)
      })
      const s = store(),
        calls = [
          s.dispatch(restoreDeletedFiles([1])),
          s.dispatch(restoreDeletedFiles([2])),
        ]
      restores[first].resolve({ restored: 1 })
      await calls[first]
      await vi.advanceTimersByTimeAsync(100)
      expect(readIndex).toBe(0)
      restores[second].resolve({ restored: 1 })
      await calls[second]
      await vi.advanceTimersByTimeAsync(100)
      expect(readIndex).toBe(2)
      reads[1].resolve({ results: [folder(2)] })
      await vi.advanceTimersByTimeAsync(0)
      expect(s.getState().files.folders.map((f) => f.id)).toEqual([2])
      reads[0].resolve({ results: [folder(1)] })
      await vi.advanceTimersByTimeAsync(0)
      expect(s.getState().files.folders.map((f) => f.id)).toEqual([2])
      expect(Object.keys(s.getState().files.folderMutationRequests)).toEqual([])
    }
  )
})
