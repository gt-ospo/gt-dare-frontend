import { useLayoutEffect, useRef, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { RootState, AppDispatch } from '../../redux/store'
import { FolderIcon } from 'lucide-react'
import { closeMoveModal, clearSelectedItems } from '../../redux/fileSlice'
import {
  moveFilesToFolder,
  refreshFilesWithOutcome,
  isFilesRefreshCurrent,
  refreshFoldersWithOutcome,
  isFoldersRefreshCurrent,
} from '../../redux/asyncThunks/file'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { RadioGroup, RadioGroupItem } from '../ui/radio-group'
import { Label } from '../ui/label'
import { getFileIcon } from '@/utils/constants/files'
import { toast } from '@/utils/toast'

const MoveFilesModal = ({
  sourceFolderId,
  locationKey,
}: {
  sourceFolderId: number | null
  locationKey: string
}) => {
  const dispatch = useDispatch<AppDispatch>()
  const { files, folders, selectedItems, isMoveModalOpen } = useSelector(
    (state: RootState) => state.files
  )
  const [selectedFolderId, setSelectedFolderId] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const openedLocation = useRef<string | undefined>(undefined)
  const isMove = sourceFolderId !== null
  useLayoutEffect(() => {
    if (!isMoveModalOpen) {
      openedLocation.current = undefined
      setSelectedFolderId('')
    } else if (openedLocation.current === undefined) {
      openedLocation.current = locationKey
    } else if (openedLocation.current !== locationKey) {
      dispatch(clearSelectedItems())
      dispatch(closeMoveModal())
      setSelectedFolderId('')
    }
  }, [dispatch, isMoveModalOpen, locationKey])
  const dialogGeneration = useRef(0)
  const isOpenRef = useRef(isMoveModalOpen)
  const selectionRef = useRef(selectedItems)
  const destinationRevision = useRef(0)
  useLayoutEffect(() => {
    isOpenRef.current = isMoveModalOpen
    dialogGeneration.current += 1
    return () => {
      isOpenRef.current = false
      dialogGeneration.current += 1
    }
  }, [isMoveModalOpen])
  useLayoutEffect(() => {
    selectionRef.current = selectedItems
  }, [selectedItems])
  const invalidateDialog = () => {
    isOpenRef.current = false
    dialogGeneration.current += 1
  }

  const selectedFiles = files.filter((file) => selectedItems.includes(file.id))

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (
      selectedFolderId &&
      !submitting &&
      selectedItems.length > 0 &&
      selectedFiles.length === selectedItems.length &&
      selectedFolderId !== String(sourceFolderId) &&
      openedLocation.current === locationKey
    ) {
      setSubmitting(true)
      const generation = dialogGeneration.current
      const submittedSelection = selectedItems
      const submittedDestinationRevision = destinationRevision.current
      try {
        await dispatch(
          moveFilesToFolder({
            fileIds: selectedItems,
            folderId: parseInt(selectedFolderId),
            sourceFolderId,
          })
        ).unwrap()
        const filesRefresh = await dispatch(refreshFilesWithOutcome())
        const foldersRefresh = await dispatch(refreshFoldersWithOutcome())
        if (!isOpenRef.current || dialogGeneration.current !== generation)
          return
        const refreshUncertain =
          !dispatch(isFilesRefreshCurrent(filesRefresh)) ||
          !dispatch(isFoldersRefreshCurrent(foldersRefresh))
        if (
          selectionRef.current !== submittedSelection ||
          destinationRevision.current !== submittedDestinationRevision
        ) {
          toast.info(
            refreshUncertain
              ? `${isMove ? 'Files moved' : 'Files added'}. Your current choices were kept; refresh this page to check the Sources list.`
              : `${isMove ? 'Files moved' : 'Files added'}. Your current choices were kept. If the view looks out of date, refresh this page.`,
            12000
          )
          return
        }
        dispatch(clearSelectedItems())
        dispatch(closeMoveModal())
        setSelectedFolderId('')
        if (refreshUncertain) {
          toast.info(
            `${isMove ? 'Files moved' : 'Files added'}, but the Sources list may not be up to date. Refresh this page to check.`,
            12000
          )
        } else {
          toast.info(
            `${isMove ? 'Files moved' : 'Files added'}. If the Sources view looks out of date, refresh this page.`,
            12000
          )
        }
      } catch {
        if (isOpenRef.current && dialogGeneration.current === generation)
          toast.error(
            `We couldn't confirm whether the files were ${isMove ? 'moved' : 'added'}. Refresh the page and check before trying again.`
          )
      } finally {
        setSubmitting(false)
      }
    }
  }

  const handleCancel = () => {
    invalidateDialog()
    dispatch(closeMoveModal())
    setSelectedFolderId('')
  }

  return (
    <Dialog
      open={isMoveModalOpen}
      onOpenChange={(open) => {
        if (!open) {
          invalidateDialog()
          dispatch(closeMoveModal())
        }
      }}
    >
      <DialogContent className='flex max-h-[86vh] flex-col sm:max-w-[500px]'>
        <DialogHeader className='shrink-0 pb-4'>
          <DialogTitle className='text-center text-xl font-semibold'>
            {isMove ? 'Move files to folder' : 'Add files to folder'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className='flex h-full min-h-0 flex-col'>
          <div className='shrink-0 space-y-4'>
            <div className='text-sm font-medium text-muted-foreground'>
              {isMove ? 'Moving' : 'Adding'} {selectedItems.length} file
              {selectedItems.length !== 1 ? 's' : ''}:
            </div>
            <div className='grid max-h-36 grid-cols-2 gap-2 overflow-y-auto rounded-md border border-border p-2'>
              {selectedFiles.map((file) => (
                <div
                  key={file.id}
                  className='flex items-center rounded-md border bg-card p-2 shadow-xs hover:bg-accent'
                >
                  <div className='mr-2 shrink-0'>
                    {getFileIcon(file.fileType)}
                  </div>
                  <div className='min-w-0 flex-1'>
                    <p className='truncate text-sm font-medium text-foreground'>
                      {file.name || 'Unnamed'}
                    </p>
                    <p className='truncate text-xs text-muted-foreground'>
                      {file.fileType || 'Unknown'}
                    </p>
                  </div>
                </div>
              ))}
              {selectedFiles.length === 0 && (
                <div className='col-span-2 py-3 text-center text-muted-foreground'>
                  No files selected
                </div>
              )}
            </div>
          </div>

          <div className='flex min-h-0 flex-1 flex-col py-4'>
            <Label className='mb-3 shrink-0 text-base font-medium'>
              Select destination folder:
            </Label>
            <div className='overflow-y-auto pr-1'>
              <RadioGroup
                value={selectedFolderId}
                onValueChange={(value) => {
                  destinationRevision.current += 1
                  setSelectedFolderId(value)
                }}
              >
                {folders.map((folder) => {
                  const fileCount = folder.files?.length || 0
                  return (
                    <Label
                      key={folder.id}
                      htmlFor={`folder-${folder.id}`}
                      className={`flex cursor-pointer items-center space-x-3 rounded-lg border p-3 transition-colors hover:bg-accent ${
                        selectedFolderId === folder.id.toString()
                          ? 'border-primary bg-primary/10'
                          : 'border-border'
                      }`}
                    >
                      <RadioGroupItem
                        value={folder.id.toString()}
                        id={`folder-${folder.id}`}
                        disabled={folder.id === sourceFolderId}
                        className='shrink-0'
                      />
                      <div className='flex min-w-0 flex-1 items-center space-x-3'>
                        <FolderIcon className='h-5 w-5 shrink-0 text-primary' />
                        <div className='min-w-0 flex-1'>
                          <div className='flex items-center space-x-2'>
                            <span className='truncate font-medium'>
                              {folder.name}
                            </span>
                            {fileCount > 0 && (
                              <span className='shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground'>
                                {fileCount} {fileCount === 1 ? 'file' : 'files'}
                              </span>
                            )}
                          </div>
                          <div className='mt-1 text-xs text-muted-foreground'>
                            Last updated:{' '}
                            {new Date(folder.updatedAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </Label>
                  )
                })}
              </RadioGroup>
              {folders.length === 0 && (
                <div className='py-8 text-center text-sm text-muted-foreground'>
                  No folders available. Create a folder first.
                </div>
              )}
            </div>
          </div>

          <DialogFooter className='shrink-0 gap-2 border-t pt-4'>
            <Button type='button' variant='outline' onClick={handleCancel}>
              Cancel
            </Button>
            <Button
              type='submit'
              disabled={
                !selectedFolderId ||
                submitting ||
                selectedItems.length === 0 ||
                selectedFiles.length !== selectedItems.length ||
                selectedFolderId === String(sourceFolderId)
              }
              className='bg-secondary text-secondary-foreground hover:bg-secondary/80'
            >
              {submitting ? 'Working…' : isMove ? 'Move files' : 'Add files'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default MoveFilesModal
