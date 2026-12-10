import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { act, create } from 'react-test-renderer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { checkJobStatusesAPI, getFilesAPI, getFoldersAPI } from '@/api/files'
import filesReducer from '@/redux/fileSlice'
import { initialState } from '@/redux/initialState/files'
import { FileStatus } from '@/utils/constants/file'
import FileStatusPoller from './FileStatusPoller'

vi.mock('@/api/files', () => ({
  checkJobStatusesAPI: vi.fn(),
  getFilesAPI: vi.fn(),
  getFoldersAPI: vi.fn(),
}))

let renderer

function mountProcessingFile() {
  const store = configureStore({
    reducer: { files: filesReducer },
    preloadedState: {
      files: {
        ...initialState,
        files: [{ id: 17, status: FileStatus.PROCESSING }],
      },
    },
  })
  act(() => {
    renderer = create(
      <Provider store={store}>
        <FileStatusPoller />
      </Provider>
    )
  })
  return store
}

const tick = () => act(() => vi.advanceTimersByTimeAsync(5000))

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  getFoldersAPI.mockResolvedValue({ results: [] })
})

afterEach(() => {
  act(() => renderer?.unmount())
  renderer = undefined
  vi.restoreAllMocks()
  vi.resetAllMocks()
  vi.useRealTimers()
})

it('retries after a failed poll and refreshes the completed file', async () => {
  checkJobStatusesAPI
    .mockRejectedValueOnce(new Error('temporarily offline'))
    .mockResolvedValueOnce([{ fileId: 17, statusCode: FileStatus.PROCESSED }])
  getFilesAPI.mockResolvedValue({
    results: [{ id: 17, status: FileStatus.PROCESSED, name: 'indexed.pdf' }],
  })
  const store = mountProcessingFile()

  await tick()
  expect(store.getState().files.error).toBe('temporarily offline')
  await tick()
  expect(checkJobStatusesAPI).toHaveBeenCalledTimes(2)
  expect(checkJobStatusesAPI).toHaveBeenNthCalledWith(2, [17])
  expect(store.getState().files.files[0]).toMatchObject({
    name: 'indexed.pdf',
    status: FileStatus.PROCESSED,
  })
  expect(getFoldersAPI).toHaveBeenCalled()
  await tick()
  expect(checkJobStatusesAPI).toHaveBeenCalledTimes(2)
})

it('stops polling when the component unmounts between retries', async () => {
  checkJobStatusesAPI.mockRejectedValueOnce(new Error('temporarily offline'))
  mountProcessingFile()
  await tick()
  act(() => renderer.unmount())
  renderer = undefined
  await tick()
  expect(checkJobStatusesAPI).toHaveBeenCalledTimes(1)
})
