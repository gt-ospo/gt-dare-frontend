import { createAction, createAsyncThunk } from '@reduxjs/toolkit'
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit'
import {
  getFileViewerCapabilitiesAPI,
  reprocessFileAPI,
  uploadFileAPI,
  trashFilesAPI,
  getFilesAPI,
  checkJobStatusesAPI,
  getFoldersAPI,
  createFolderAPI,
  deleteFolderAPI,
  updateFolderAPI,
  moveFilesToFolderAPI,
  removeFileFromFolderAPI,
  updateFileTagsAPI,
  getSharedFilesAPI,
  importSharedFileAPI,
  shareFileWithUserAPI,
  togglePublicShareAPI,
  startFileOcrRunAPI,
  getVisionModelsAPI,
  getEmbeddingModelsAPI,
  updateVisionModelAPI,
  bulkTagFilesAPI,
  bulkUntagFilesAPI,
  searchFileContentsAPI,
  getDeletedFilesAPI,
  restoreFilesAPI,
  purgeFilesAPI,
} from '../../api/files'
import {
  BulkTagRequest,
  DeletedFile,
  MyFile,
  FileState,
  FileReprocessingRequest,
  EmbeddingSelection,
  MyFolder,
  FolderUploadFailure,
} from '../types/files'
import {
  DocumentProcessingMode,
  FOLDER_UPLOAD_BATCH_FILES,
  UPLOAD_BATCH_FILES,
} from '@/utils/constants/file'
import { toUploadBatches } from '@/utils/uploadBatches'

export const startFileOcrRun = createAsyncThunk(
  'files/startFileOcrRun',
  async (
    {
      fileId,
      pageLimit,
      modelIdentifier,
    }: { fileId: number; pageLimit: number; modelIdentifier: string },
    thunkAPI
  ) => {
    try {
      return await startFileOcrRunAPI(fileId, pageLimit, modelIdentifier)
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const fetchVisionModels = createAsyncThunk(
  'files/fetchVisionModels',
  async (_, thunkAPI) => {
    try {
      return await getVisionModelsAPI()
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const fetchEmbeddingModels = createAsyncThunk(
  'files/fetchEmbeddingModels',
  async (_, thunkAPI) => {
    try {
      return await getEmbeddingModelsAPI()
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const updateVisionModel = createAsyncThunk(
  'files/updateVisionModel',
  async (modelIdentifier: string, thunkAPI) => {
    try {
      return await updateVisionModelAPI(modelIdentifier)
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const getFiles = createAsyncThunk(
  'files/getFiles',
  async (_, thunkAPI) => {
    try {
      for (let attempt = 0; attempt <= 10; attempt++) {
        if (thunkAPI.signal.aborted)
          return thunkAPI.rejectWithValue('Loading was cancelled.')
        const before = (thunkAPI.getState() as FileRefreshState).files
        if (Object.keys(before.folderMutationRequests).length) {
          if (attempt === 10) break
          await new Promise((resolve) => setTimeout(resolve, 100))
          continue
        }
        const version = before.fileMutationVersion
        const response = await getFilesAPI()
        if (!response || !Array.isArray(response.results))
          throw new Error('Invalid file list response.')
        const after = (thunkAPI.getState() as FileRefreshState).files
        if (
          version === after.fileMutationVersion &&
          !Object.keys(after.folderMutationRequests).length
        )
          return {
            ...response,
            observedMutationVersion: version,
          } as typeof response & { observedMutationVersion?: number }
      }
      return thunkAPI.rejectWithValue(
        'Files changed while loading. Please retry.'
      )
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

type FilesRefreshOutcome = {
  status: 'applied' | 'failed' | 'not_applied'
  requestId: string
}
type FileRefreshState = { files: FileState }
type FileRefreshDispatch = ThunkDispatch<
  FileRefreshState,
  unknown,
  UnknownAction
>

// A consistent read can time out behind a slow change. Once that change
// settles, retry only lists whose last read failed and that are not in flight.
const recoverFailedReadsAfterChange = (
  dispatch: ThunkDispatch<unknown, unknown, UnknownAction>,
  getState: () => unknown
) => {
  setTimeout(() => {
    const files = (getState() as FileRefreshState).files
    if (files.filesRefreshFailed && !files.getFilesRequestId)
      void dispatch(getFiles())
    if (files.foldersRefreshFailed && !files.getFoldersRequestId)
      void dispatch(getFolders())
  }, 0)
}

// A failed response can follow a partial or committed mutation. Refresh only
// after the rejection has reached reducers; these reads never retry mutations.
const reconcileAfterUncertainChange = (
  dispatch: ThunkDispatch<unknown, unknown, UnknownAction>
) => {
  setTimeout(() => {
    void dispatch(getFiles())
    void dispatch(getFolders())
  }, 0)
}

/** Applied at observation time, not a guarantee of server freshness. */
export const isFilesRefreshCurrent =
  (outcome: FilesRefreshOutcome) =>
  (
    _dispatch: FileRefreshDispatch,
    getState: () => FileRefreshState
  ): boolean => {
    const files = getState().files
    return (
      outcome.status === 'applied' &&
      files.getFilesRequestId === null &&
      files.getFilesLatestStartedRequestId === outcome.requestId &&
      files.getFilesAppliedRequestId === outcome.requestId &&
      files.getFilesAppliedAtMutationVersion === files.fileMutationVersion
    )
  }

export const refreshFilesWithOutcome =
  () =>
  async (
    dispatch: FileRefreshDispatch,
    getState: () => FileRefreshState
  ): Promise<FilesRefreshOutcome> => {
    const result = await dispatch(getFiles())
    if (!getFiles.fulfilled.match(result))
      return { status: 'failed', requestId: result.meta.requestId }
    const outcome: FilesRefreshOutcome = {
      status: 'applied',
      requestId: result.meta.requestId,
    }
    return isFilesRefreshCurrent(outcome)(dispatch, getState)
      ? outcome
      : { ...outcome, status: 'not_applied' }
  }

export const getDeletedFiles = createAsyncThunk<
  DeletedFile[],
  void,
  { rejectValue: string }
>('files/getDeletedFiles', async (_, thunkAPI) => {
  try {
    return await getDeletedFilesAPI()
  } catch (error) {
    return thunkAPI.rejectWithValue((error as Error).message)
  }
})

export const confirmedRestoreBeforeRefresh = createAction(
  'files/confirmedRestoreBeforeRefresh'
)

export const restoreDeletedFiles = createAsyncThunk<
  number[],
  number[],
  { rejectValue: string }
>('files/restoreDeletedFiles', async (fileIds, thunkAPI) => {
  try {
    const result = await restoreFilesAPI(fileIds)
    if (
      !result ||
      !Number.isInteger(result.restored) ||
      result.restored !== new Set(fileIds).size
    ) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue(
        'The restore could not be fully confirmed.'
      )
    }
    // Invalidate earlier folder reads before starting this restore's refresh.
    thunkAPI.dispatch(confirmedRestoreBeforeRefresh())
    // Restored files rejoin their folders and tags.
    thunkAPI.dispatch(getFiles())
    thunkAPI.dispatch(getFolders())
    recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
    return fileIds
  } catch (error) {
    reconcileAfterUncertainChange(thunkAPI.dispatch)
    return thunkAPI.rejectWithValue((error as Error).message)
  }
})

export const purgeDeletedFiles = createAsyncThunk<
  number[],
  number[],
  { rejectValue: string }
>('files/purgeDeletedFiles', async (fileIds, thunkAPI) => {
  const expected = new Set(fileIds).size
  if (expected === 0) {
    reconcileAfterUncertainChange(thunkAPI.dispatch)
    return thunkAPI.rejectWithValue('No files were selected for deletion.')
  }
  try {
    const result = await purgeFilesAPI(fileIds)
    if (
      !result ||
      !Number.isInteger(result.deleted) ||
      result.deleted !== expected
    ) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue(
        'The deletion could not be fully confirmed.'
      )
    }
    recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
    return fileIds
  } catch (error) {
    reconcileAfterUncertainChange(thunkAPI.dispatch)
    return thunkAPI.rejectWithValue((error as Error).message)
  }
})

export const updateFileTags = createAsyncThunk(
  'files/updateFileTags',
  async (
    { fileId, tagIds }: { fileId: number; tagIds: number[] },
    thunkAPI
  ) => {
    try {
      const response = await updateFileTagsAPI(fileId, tagIds)
      return response
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const uploadNewFile = createAsyncThunk(
  'files/uploadNewFile',
  async (
    {
      files,
      tags,
      processingMode = DocumentProcessingMode.Advanced,
      embedding,
    }: {
      files: File[]
      tags: number[]
      processingMode?: DocumentProcessingMode
      embedding?: EmbeddingSelection
    },
    thunkAPI
  ) => {
    try {
      const responses: MyFile[] = []
      for (const batch of toUploadBatches(files, UPLOAD_BATCH_FILES)) {
        const formData = new FormData()
        formData.append('processing_mode', processingMode)
        if (embedding && embedding.model !== 'granite') {
          formData.append('embedding_model', embedding.model)
          if (embedding.connectionId) {
            formData.append('embedding_connection_id', embedding.connectionId)
          }
        }
        batch.forEach((file) => {
          formData.append('files', file)
          formData.append('names', file.name)
        })
        if (tags && tags.length > 0) {
          formData.append('tags', JSON.stringify(tags))
        }
        const response = await uploadFileAPI(formData)
        response.forEach((file) => {
          responses.push(file)
        })
      }

      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return responses
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const trashFiles = createAsyncThunk(
  'files/trashFiles',
  async (fileIds: number[], thunkAPI) => {
    try {
      const result = await trashFilesAPI(fileIds)
      if (
        !result ||
        !Number.isInteger(result.deleted) ||
        result.deleted !== new Set(fileIds).size
      ) {
        reconcileAfterUncertainChange(thunkAPI.dispatch)
        return thunkAPI.rejectWithValue(
          'The move to Recently deleted could not be fully confirmed.'
        )
      }
      thunkAPI.dispatch(getDeletedFiles())
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return fileIds
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const checkJobStatuses = createAsyncThunk(
  'files/checkJobStatuses',
  async (fileIds: number[], thunkAPI) => {
    try {
      const response = await checkJobStatusesAPI(fileIds)
      return response.map((item) => ({
        fileId: item.fileId,
        status: item.statusCode,
        jobId: item.jobId,
        jobStatus: item.jobStatus,
        processingStage: item.processingStage,
        parserName: item.parserName,
      }))
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const getFolders = createAsyncThunk(
  'files/getFolders',
  async (_, thunkAPI) => {
    try {
      for (let attempt = 0; attempt <= 10; attempt++) {
        if (thunkAPI.signal.aborted)
          return thunkAPI.rejectWithValue('Loading was cancelled.')
        const before = (thunkAPI.getState() as FileRefreshState).files
        if (Object.keys(before.folderMutationRequests).length) {
          if (attempt === 10) break
          await new Promise((resolve) => setTimeout(resolve, 100))
          continue
        }
        const version = before.folderMutationVersion
        const response = await getFoldersAPI()
        if (!response || !Array.isArray(response.results))
          throw new Error('Invalid folder list response.')
        const after = (thunkAPI.getState() as FileRefreshState).files
        if (
          version === after.folderMutationVersion &&
          !Object.keys(after.folderMutationRequests).length
        )
          return {
            ...response,
            observedMutationVersion: version,
          } as typeof response & { observedMutationVersion?: number }
      }
      return thunkAPI.rejectWithValue(
        'Folders changed while loading. Please retry.'
      )
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

type FoldersRefreshOutcome = {
  status: 'applied' | 'failed' | 'not_applied'
  requestId: string
}

/** Applied at observation time, not a guarantee of server freshness or completeness. */
export const isFoldersRefreshCurrent =
  (outcome: FoldersRefreshOutcome) =>
  (
    _dispatch: FileRefreshDispatch,
    getState: () => FileRefreshState
  ): boolean => {
    const files = getState().files
    return (
      outcome.status === 'applied' &&
      Object.keys(files.folderMutationRequests).length === 0 &&
      files.getFoldersRequestId === null &&
      files.getFoldersLatestStartedRequestId === outcome.requestId &&
      files.getFoldersAppliedRequestId === outcome.requestId &&
      files.getFoldersAppliedAtMutationVersion === files.folderMutationVersion
    )
  }

export const refreshFoldersWithOutcome =
  () =>
  async (
    dispatch: FileRefreshDispatch,
    getState: () => FileRefreshState
  ): Promise<FoldersRefreshOutcome> => {
    const result = await dispatch(getFolders())
    if (!getFolders.fulfilled.match(result)) {
      return { status: 'failed', requestId: result.meta.requestId }
    }
    const outcome: FoldersRefreshOutcome = {
      status: 'applied',
      requestId: result.meta.requestId,
    }
    return isFoldersRefreshCurrent(outcome)(dispatch, getState)
      ? outcome
      : { ...outcome, status: 'not_applied' }
  }

export const createFolder = createAsyncThunk(
  'files/createFolder',
  async (name: string, thunkAPI) => {
    try {
      const response = await createFolderAPI(name)
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return response
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const deleteFolder = createAsyncThunk(
  'files/deleteFolder',
  async (id: number, thunkAPI) => {
    try {
      await deleteFolderAPI(id)
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return id
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const updateFolder = createAsyncThunk(
  'files/updateFolder',
  async ({ id, name }: { id: number; name: string }, thunkAPI) => {
    try {
      const response = await updateFolderAPI(id, name)
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return response
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const moveFilesToFolder = createAsyncThunk(
  'files/moveFilesToFolder',
  async (
    {
      fileIds,
      folderId,
      sourceFolderId = null,
    }: { fileIds: number[]; folderId: number; sourceFolderId?: number | null },
    thunkAPI
  ) => {
    try {
      await moveFilesToFolderAPI(fileIds, folderId, sourceFolderId)
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return { fileIds, folderId }
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const removeFileFromFolder = createAsyncThunk(
  'files/removeFileFromFolder',
  async (
    { fileId, folderId }: { fileId: number; folderId: number },
    thunkAPI
  ) => {
    try {
      await removeFileFromFolderAPI(fileId, folderId)
      recoverFailedReadsAfterChange(thunkAPI.dispatch, thunkAPI.getState)
      return { fileId, folderId }
    } catch (error) {
      reconcileAfterUncertainChange(thunkAPI.dispatch)
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

const folderBatchForm = (batch: File[], folderId: number): FormData => {
  const formData = new FormData()
  formData.append('folder_id', String(folderId))
  batch.forEach((file) => {
    formData.append('files', file)
    formData.append('names', file.name)
  })
  return formData
}

/** Creates the folder, then saves each size-capped batch into it. When a
 *  batch fails, the files saved before it stay; an empty folder is removed. */
export const uploadFolder = createAsyncThunk<
  MyFolder,
  { files: File[]; folderName: string },
  { rejectValue: FolderUploadFailure }
>('files/uploadFolder', async ({ files, folderName }, thunkAPI) => {
  const fail = (error: unknown, uploaded: number) =>
    thunkAPI.rejectWithValue({
      reason: (error as Error).message,
      folderName,
      uploaded,
      total: files.length,
    })

  let folder: MyFolder
  try {
    folder = await createFolderAPI(folderName)
  } catch (error) {
    return fail(error, 0)
  }

  const uploaded: MyFile[] = []
  try {
    for (const batch of toUploadBatches(files, FOLDER_UPLOAD_BATCH_FILES)) {
      uploaded.push(...(await uploadFileAPI(folderBatchForm(batch, folder.id))))
    }
  } catch (error) {
    // An empty folder would block its name. If removing it fails too, the
    // dialog's folder refresh shows it.
    if (uploaded.length === 0) {
      await deleteFolderAPI(folder.id).catch(() => undefined)
    }
    return fail(error, uploaded.length)
  }
  return { ...folder, files: uploaded, fileCount: uploaded.length }
})

export const getSharedFiles = createAsyncThunk(
  'files/getSharedFiles',
  async (_, thunkAPI) => {
    try {
      const response = await getSharedFilesAPI()
      return response
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const importSharedFile = createAsyncThunk(
  'files/importSharedFile',
  async (fileId: number, thunkAPI) => {
    try {
      const response = await importSharedFileAPI(fileId)
      return response
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const shareFileWithUser = createAsyncThunk(
  'files/shareFileWithUser',
  async ({ fileId, email }: { fileId: number; email: string }, thunkAPI) => {
    try {
      await shareFileWithUserAPI(fileId, email)
      return fileId
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const togglePublicShare = createAsyncThunk(
  'files/togglePublicShare',
  async (
    {
      fileId,
      shareWithEveryone,
    }: { fileId: number; shareWithEveryone: boolean },
    thunkAPI
  ) => {
    try {
      const response = await togglePublicShareAPI(fileId, shareWithEveryone)
      return response
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const fetchFileViewerCapabilities = createAsyncThunk(
  'files/fetchFileViewerCapabilities',
  async (fileId: number) => getFileViewerCapabilitiesAPI(fileId)
)

export const reprocessFile = createAsyncThunk(
  'files/reprocessFile',
  async (request: FileReprocessingRequest, thunkAPI) => {
    try {
      return await reprocessFileAPI(request)
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const bulkTagFiles = createAsyncThunk(
  'files/bulkTagFiles',
  async (request: BulkTagRequest, thunkAPI) => {
    try {
      return await bulkTagFilesAPI(request)
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const bulkUntagFiles = createAsyncThunk(
  'files/bulkUntagFiles',
  async (request: BulkTagRequest, thunkAPI) => {
    try {
      return await bulkUntagFilesAPI(request)
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

export const searchFileContents = createAsyncThunk(
  'files/searchFileContents',
  async (query: string, thunkAPI) => {
    try {
      const { results } = await searchFileContentsAPI(query)
      return results
    } catch (error) {
      return thunkAPI.rejectWithValue((error as Error).message)
    }
  }
)

/** Deletes the files first, so a failure leaves the folder to retry from. */
export const deleteFolderWithFiles = createAsyncThunk(
  'files/deleteFolderWithFiles',
  async (
    { folderId, fileIds }: { folderId: number; fileIds: number[] },
    thunkAPI
  ) => {
    if (fileIds.length > 0) {
      await thunkAPI.dispatch(trashFiles(fileIds)).unwrap()
    }
    await thunkAPI.dispatch(deleteFolder(folderId)).unwrap()
    await thunkAPI.dispatch(getFolders())
  }
)
