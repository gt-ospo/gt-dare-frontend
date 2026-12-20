import React, { useEffect, useState, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { RootState, AppDispatch } from '../../redux/store'
import { setError } from '../../redux/fileSlice'
import type { FolderUploadFailure } from '../../redux/types/files'
import {
  refreshFilesWithOutcome,
  isFilesRefreshCurrent,
  refreshFoldersWithOutcome,
  isFoldersRefreshCurrent,
  uploadFolder,
} from '../../redux/asyncThunks/file'
import { CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/solid'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { isAllowedFileType } from '@/utils/files'
import { toast } from '@/utils/toast'
import {
  captureDroppedFolders,
  readDroppedFolders,
} from '@/utils/droppedFolders'
import {
  ALLOWED_TYPES_LABEL,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_MB,
} from '@/utils/constants/file'

const folderUploadMessage = ({
  reason,
  folderName,
  uploaded,
  total,
}: FolderUploadFailure): string =>
  uploaded === 0
    ? reason
    : `Uploaded ${uploaded} of ${total} files before the upload failed: ${reason}. ` +
      `They are in "${folderName}". Upload the rest, then use Add to folder.`

interface FolderUploadModalProps {
  isOpen: boolean
  onClose: () => void
}

const FolderUploadModal: React.FC<FolderUploadModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [fileErrors, setFileErrors] = useState<string[]>([])
  const [folderName, setFolderName] = useState<string>('')
  const [readingFolder, setReadingFolder] = useState(false)
  const [error, setDialogError] = useState('')
  const folderInputRef = useRef<HTMLInputElement>(null)
  const selectionGeneration = useRef(0)
  const isOpenRef = useRef(isOpen)
  isOpenRef.current = isOpen
  const dispatch = useDispatch<AppDispatch>()
  const selectedNames = selectedFiles.map((file) => file.name.toLowerCase())
  const hasDuplicateNames = new Set(selectedNames).size !== selectedNames.length

  useEffect(
    () => () => {
      selectionGeneration.current += 1
    },
    [isOpen]
  )

  useEffect(() => {
    if (!isOpen) {
      setReadingFolder(false)
      setDialogError('')
    }
  }, [isOpen])

  useEffect(() => {
    const setupFolderInput = () => {
      if (folderInputRef.current) {
        const input = folderInputRef.current

        input.setAttribute('webkitdirectory', '')
        input.setAttribute('directory', '')
        input.setAttribute('mozdirectory', '')
        ;(
          input as HTMLInputElement & {
            webkitdirectory: boolean
            directory: boolean
          }
        ).webkitdirectory = true
        ;(input as HTMLInputElement & { directory: boolean }).directory = true

        return true
      }
      return false
    }

    if (isOpen) {
      if (!setupFolderInput()) {
        const timer = setTimeout(() => {
          setupFolderInput()
        }, 100)
        return () => clearTimeout(timer)
      }
    }
  }, [isOpen])

  const setFolderInputRef = (element: HTMLInputElement | null) => {
    if (folderInputRef.current !== element) {
      ;(
        folderInputRef as React.MutableRefObject<HTMLInputElement | null>
      ).current = element
    }
    if (element && isOpen) {
      element.setAttribute('webkitdirectory', '')
      element.setAttribute('directory', '')
      element.setAttribute('mozdirectory', '')
      ;(
        element as HTMLInputElement & {
          webkitdirectory: boolean
          directory: boolean
        }
      ).webkitdirectory = true
      ;(element as HTMLInputElement & { directory: boolean }).directory = true
    }
  }

  const { loading } = useSelector((state: RootState) => state.files)

  const showError = (message: string) => {
    setDialogError(message)
    dispatch(setError(message))
  }

  const handleUploadClick = async () => {
    if (selectedFiles.length > 0 && folderName.trim()) {
      const generation = selectionGeneration.current
      setDialogError('')
      const result = await dispatch(
        uploadFolder({
          files: selectedFiles,
          folderName: folderName.trim(),
        })
      )
      const filesRefresh = await dispatch(refreshFilesWithOutcome())
      const foldersRefresh = await dispatch(refreshFoldersWithOutcome())
      if (generation !== selectionGeneration.current || !isOpenRef.current)
        return
      if (uploadFolder.rejected.match(result)) {
        setDialogError(
          result.payload
            ? folderUploadMessage(result.payload)
            : 'Failed to upload folder'
        )
        return
      }
      setSelectedFiles([])
      setFileErrors([])
      setFolderName('')
      setDialogError('')
      dispatch(setError(''))
      onClose()
      if (
        !dispatch(isFilesRefreshCurrent(filesRefresh)) ||
        !dispatch(isFoldersRefreshCurrent(foldersRefresh))
      ) {
        toast.info(
          'Folder uploaded, but the Sources list may not be up to date. Refresh this page to check.',
          12000
        )
      } else {
        toast.info(
          'Folder uploaded. If the Sources view looks out of date, refresh this page.',
          12000
        )
      }
    } else {
      if (!folderName.trim()) {
        showError('Folder name is required')
      } else {
        showError('No valid files selected')
      }
    }
  }

  const handleFileSelection = (files: FileList | File[] | null) => {
    if (files && files.length > 0) {
      if (error) {
        setDialogError('')
        dispatch(setError(''))
      }

      const validFiles: File[] = []
      const errors: string[] = []

      for (const file of files) {
        if (file.size === 0) {
          errors.push(`File "${file.name}" is empty and has been discarded.`)
          continue
        }
        if (file.size > MAX_FILE_SIZE) {
          errors.push(
            `File "${file.name}" exceeds ${MAX_FILE_SIZE_MB} MB and has been discarded.`
          )
          continue
        }
        if (!isAllowedFileType(file)) {
          errors.push(
            `“${file.name}” is not a supported type and was left out. Supported types: ${ALLOWED_TYPES_LABEL}.`
          )
          continue
        }
        validFiles.push(file)
      }

      setSelectedFiles(validFiles)
      setFileErrors(errors)
    } else {
      setSelectedFiles([])
      setFileErrors([])
    }
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    selectionGeneration.current += 1
    setReadingFolder(false)
    const files = event.target.files

    if (files && files.length > 0) {
      const firstFile = files[0]

      if (firstFile.webkitRelativePath) {
        const folderPath = firstFile.webkitRelativePath.split('/')[0]
        setFolderName(folderPath)
      } else {
        const fileName = firstFile.name
        const folderFromName = fileName.includes('/')
          ? fileName.split('/')[0]
          : ''
        if (folderFromName) {
          setFolderName(folderFromName)
        }
      }
    }
    handleFileSelection(Array.from(files ?? []))
  }

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const generation = ++selectionGeneration.current
    setReadingFolder(true)
    try {
      const captured = captureDroppedFolders(event.dataTransfer)
      const {
        files,
        folderName: droppedName,
        fromDirectory,
      } = await readDroppedFolders(captured)
      if (generation !== selectionGeneration.current || !isOpenRef.current)
        return
      const relativePath = files[0]?.webkitRelativePath || files[0]?.name || ''
      const inferredName =
        droppedName ||
        (relativePath.includes('/') ? relativePath.split('/')[0] : '')
      if (fromDirectory && !droppedName) setFolderName('')
      else if (inferredName) setFolderName(inferredName)
      if (!files.length) {
        setSelectedFiles([])
        setFileErrors([])
        showError('No files were found. Try browsing for the folder.')
      } else {
        handleFileSelection(files)
      }
    } catch {
      if (generation !== selectionGeneration.current || !isOpenRef.current)
        return
      setSelectedFiles([])
      setFileErrors([])
      showError('Could not read the folder. Try browsing for it.')
    } finally {
      if (generation === selectionGeneration.current && isOpenRef.current)
        setReadingFolder(false)
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
  }

  const handleClose = () => {
    selectionGeneration.current += 1
    setReadingFolder(false)
    setSelectedFiles([])
    setFileErrors([])
    setFolderName('')
    setDialogError('')
    dispatch(setError(''))
    onClose()
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleClose()
        }
      }}
    >
      <DialogContent className='mx-auto w-[90vw] max-w-md rounded-lg bg-card p-6 shadow-lg'>
        <DialogHeader>
          <DialogTitle className='text-lg font-semibold text-foreground'>
            Folder Upload
          </DialogTitle>
          <DialogDescription className='text-sm text-muted-foreground'>
            Upload a folder with multiple files.
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='folderName'>Folder Name</Label>
            <Input
              id='folderName'
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder='Enter folder name'
              required
            />
          </div>

          <div
            className={`border-2 border-dashed ${
              error
                ? 'border-red-300 bg-red-50'
                : 'border-border bg-muted hover:bg-accent'
            } cursor-pointer rounded-lg p-4 text-center transition`}
            onClick={() => folderInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
          >
            {readingFolder ? (
              <div role='status' className='text-sm text-muted-foreground'>
                Reading folder...
              </div>
            ) : selectedFiles.length > 0 && !error ? (
              <div className='flex flex-col items-center justify-center space-y-2'>
                <CheckCircleIcon className='h-6 w-6 text-green-600' />
                <span className='text-sm font-medium text-green-700'>
                  {selectedFiles.length} file(s) ready to upload
                </span>
                <ul className='max-h-24 w-full overflow-auto text-xs text-muted-foreground'>
                  {selectedFiles.map((file, index) => (
                    <li key={index}>{file.name}</li>
                  ))}
                </ul>
              </div>
            ) : error ? (
              <div className='flex items-center justify-center space-x-2'>
                <XMarkIcon className='h-6 w-6 text-red-600' />
                <span className='text-sm font-medium text-red-700'>
                  Upload failed
                </span>
              </div>
            ) : (
              <div className='font-medium text-muted-foreground'>
                <div>Drop your folder here</div>
                <div className='mt-1 text-xs text-muted-foreground'>
                  Select a folder to upload all its files at once
                </div>
              </div>
            )}
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='mt-3'
              onClick={(event) => {
                event.stopPropagation()
                folderInputRef.current?.click()
              }}
            >
              Browse folders
            </Button>
            <input
              ref={setFolderInputRef}
              type='file'
              multiple
              onChange={handleFileChange}
              className='hidden'
            />
            <span className='mt-2 block text-xs text-muted-foreground'>
              Maximum size per file: {MAX_FILE_SIZE_MB} MB
            </span>
            <span className='mt-1 block text-xs text-muted-foreground'>
              Files from subfolders are placed together; subfolders are not
              preserved.
            </span>
          </div>
          {fileErrors.length > 0 && (
            <div role='alert' className='text-center text-sm text-red-500'>
              <p>Some files were discarded due to errors:</p>
              <ul className='max-h-24 w-full list-inside list-disc overflow-auto'>
                {fileErrors.map((err, index) => (
                  <li key={index}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {hasDuplicateNames && (
            <div
              role='status'
              className='text-center text-sm text-muted-foreground'
            >
              Some files share a name and may be hard to tell apart after
              upload. Consider renaming them first.
            </div>
          )}
          {error && (
            <div role='alert' className='text-center text-sm text-red-500'>
              {error}
            </div>
          )}
        </div>

        <DialogFooter className='flex justify-end gap-2'>
          <Button variant='outline' onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleUploadClick}
            disabled={
              selectedFiles.length === 0 ||
              !folderName.trim() ||
              loading ||
              readingFolder
            }
          >
            {loading ? 'Uploading...' : 'Upload Folder'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default FolderUploadModal
