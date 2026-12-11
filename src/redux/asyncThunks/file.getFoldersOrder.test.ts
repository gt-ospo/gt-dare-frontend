import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
const request = vi.hoisted(() => vi.fn())
vi.mock('@/utils/requests', () => ({ baseRequest: request }))
import reducer from '@/redux/fileSlice'
import { getFolders, restoreDeletedFiles, refreshFoldersWithOutcome, isFoldersRefreshCurrent } from './file'

function deferred() {
  let resolve!: (value: unknown) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<unknown>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
const folder = (id: number) => ({ id, name: `Folder ${id}`, files: [] })
const store = () => configureStore({ reducer: { files: reducer } })
beforeEach(() => { request.mockReset() })
describe('folder refresh ordering', () => {
  it('keeps the latest read and ignores a delayed earlier success', async () => {
    const a = deferred(), b = deferred(); request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const s = store(), old = s.dispatch(getFolders()), latest = s.dispatch(refreshFoldersWithOutcome())
    b.resolve({ results: [folder(2)], next: 'more' }); const outcome = await latest
    a.resolve({ results: [folder(1)] }); await old
    expect(s.getState().files.folders.map(f => f.id)).toEqual([2])
    expect(outcome.status).toBe('applied'); expect(s.dispatch(isFoldersRefreshCurrent(outcome))).toBe(true)
  })
  it('reports an earlier completed read as not applied after a later read fails', async () => {
    const a = deferred(), b = deferred(); request.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    const s = store(), old = s.dispatch(refreshFoldersWithOutcome()), latest = s.dispatch(getFolders())
    b.reject(new Error('latest failed')); await latest; a.resolve({results:[folder(1)]})
    expect((await old).status).toBe('not_applied'); expect(s.getState().files.folders).toEqual([])
    expect(s.getState().files.error).toBe('latest failed')
  })
  it.each(['createFolder','deleteFolder','updateFolder','moveFilesToFolder','removeFileFromFolder','uploadFolder','trashFiles','restoreDeletedFiles'])('discards a read started before %s begins', async (name) => {
    const a = deferred(); request.mockReturnValueOnce(a.promise); const s = store(), read = s.dispatch(refreshFoldersWithOutcome())
    s.dispatch({type:`files/${name}/pending`,meta:{requestId:'mutation'}})
    a.resolve({results:[folder(1)]}); expect((await read).status).toBe('not_applied'); expect(s.getState().files.folders).toEqual([])
  })
  it('does not claim a read is current while a folder mutation remains pending', async () => {
    const a=deferred(); request.mockReturnValueOnce(a.promise); const s=store()
    s.dispatch({type:'files/createFolder/pending',meta:{requestId:'mutation'}})
    const read=s.dispatch(refreshFoldersWithOutcome()); a.resolve({results:[folder(1)]})
    expect((await read).status).toBe('not_applied')
    s.dispatch({type:'files/createFolder/fulfilled',meta:{requestId:'mutation'},payload:folder(2)})
    expect(s.getState().files.folders.map(f=>f.id)).toEqual([1,2])
  })
  it('invalidates an applied result when another mutation starts or another refresh starts', async () => {
    request.mockResolvedValueOnce({results:[folder(1)]}); const s=store(), result=await s.dispatch(refreshFoldersWithOutcome())
    expect(s.dispatch(isFoldersRefreshCurrent(result))).toBe(true)
    s.dispatch({type:'files/removeFileFromFolder/pending',meta:{requestId:'mutation'}})
    expect(s.dispatch(isFoldersRefreshCurrent(result))).toBe(false)
  })
  it('keeps the existing post-restore folder refresh and applies its result', async () => {
    request.mockImplementation(async ({url}) => {
      if (url === 'api/files/restore/') return { restored: 1 }
      if (url === 'api/files/') return { results: [] }
      if (url === 'api/folders/') return { results: [folder(7)], next: null }
      throw new Error(`Unexpected request ${url}`)
    })
    const s = store()
    const result = await s.dispatch(restoreDeletedFiles([1]))
    expect(restoreDeletedFiles.fulfilled.match(result)).toBe(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(s.getState().files.folders.map(f => f.id)).toEqual([7])
    expect(Object.keys(s.getState().files.folderMutationRequests)).toEqual([])
  })
  it('invalidates a read if a mutation rejects after it began', async () => {
    const a = deferred(); request.mockReturnValueOnce(a.promise); const s = store()
    s.dispatch({type:'files/moveFilesToFolder/pending',meta:{requestId:'mutation'}})
    const read = s.dispatch(refreshFoldersWithOutcome())
    s.dispatch({type:'files/moveFilesToFolder/rejected',meta:{requestId:'mutation'},payload:'unknown outcome'})
    a.resolve({results:[folder(1)]})
    expect((await read).status).toBe('not_applied')
    expect(s.getState().files.folders).toEqual([])
  })

  it.each([[0, 1], [1, 0]])('preserves the newest folder refresh when overlapping restores complete %i then %i', async (first, second) => {
    const restores = [deferred(), deferred()], reads = [deferred(), deferred()]
    let restoreIndex = 0, readIndex = 0
    request.mockImplementation(({url}) => {
      if (url === 'api/files/restore/') return restores[restoreIndex++].promise
      if (url === 'api/files/') return Promise.resolve({results: []})
      if (url === 'api/folders/') return reads[readIndex++].promise
      throw new Error(`Unexpected request ${url}`)
    })
    const s = store(), calls = [s.dispatch(restoreDeletedFiles([1])), s.dispatch(restoreDeletedFiles([2]))]
    restores[first].resolve({restored: 1}); await calls[first]
    expect(readIndex).toBe(1)
    restores[second].resolve({restored: 1}); await calls[second]
    expect(readIndex).toBe(2)
    reads[1].resolve({results:[folder(2)]})
    await vi.waitFor(() => expect(s.getState().files.folders.map(f=>f.id)).toEqual([2]))
    reads[0].resolve({results:[folder(1)]})
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(s.getState().files.folders.map(f=>f.id)).toEqual([2])
    expect(Object.keys(s.getState().files.folderMutationRequests)).toEqual([])
  })

})
