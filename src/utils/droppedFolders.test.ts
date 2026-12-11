import { describe, expect, it } from 'vitest'
import { captureDroppedFolders, readDroppedFolders } from './droppedFolders'

const fileEntry = (name: string) => ({
  name,
  isFile: true,
  isDirectory: false,
  file: (resolve: (file: File) => void) => resolve({ name } as File),
})

const directory = (name: string, batches: unknown[][]) => ({
  name,
  isFile: false,
  isDirectory: true,
  createReader: () => {
    let index = 0
    return {
      readEntries: (resolve: (entries: unknown[]) => void) =>
        resolve(batches[index++] ?? []),
    }
  },
})

const capture = (entries: unknown[], files: File[] = []) =>
  captureDroppedFolders({
    items: entries.map((entry) => ({
      kind: 'file',
      webkitGetAsEntry: () => entry,
    })),
    files,
  } as unknown as DataTransfer)

describe('folder drops', () => {
  it('reads nested directories and every batch, retaining the root name', async () => {
    const nested = directory('nested', [[fileEntry('two.txt')]])
    const root = directory('project', [
      [fileEntry('one.txt')],
      [nested],
      [fileEntry('three.txt')],
    ])
    const result = await readDroppedFolders(capture([root]))
    expect(result.folderName).toBe('project')
    expect(result.fromDirectory).toBe(true)
    expect(result.files.map((file) => file.name)).toEqual([
      'one.txt',
      'two.txt',
      'three.txt',
    ])
  })

  it('rejects unreadable entries instead of silently omitting files', async () => {
    const unreadable = {
      isFile: true,
      isDirectory: false,
      file: (_resolve: unknown, reject: (error: Error) => void) =>
        reject(new Error('denied')),
    }
    await expect(
      readDroppedFolders(capture([directory('project', [[unreadable]])]))
    ).rejects.toThrow('denied')
    await expect(
      readDroppedFolders(capture([directory('project', []), null]))
    ).rejects.toThrow('Could not read all dropped items.')
  })

  it('falls back to transferred files when directory entries are unavailable', async () => {
    const file = { name: 'fallback.txt' } as File
    await expect(readDroppedFolders(capture([], [file]))).resolves.toEqual({
      files: [file],
      folderName: '',
      fromDirectory: false,
    })
  })
})
