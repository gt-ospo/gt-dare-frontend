import { ReactNode, useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import FileReprocessingDialog from '@/components/FileManager/FileReprocessingDialog'
import FileTagModal from '@/components/FileManager/FileTagModal'
import FileViewerModal from '@/components/FileManager/FileViewerModal'
import OcrApprovalDialog from '@/components/FileManager/OcrApprovalDialog'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import {
  bulkUntagFiles,
  getFiles,
  getFolders,
  removeFileFromFolder,
} from '@/redux/asyncThunks/file'
import {
  addSelectedItem,
  openShareModal,
  removeSelectedItem,
  selectContentMatches,
  selectFoldersByFileId,
  selectLibraryFiles,
  setSelectedItems,
} from '@/redux/fileSlice'
import { MyFile } from '@/redux/types/files'
import { toast } from '@/utils/toast'
import MoveToRecentlyDeletedDialog from './MoveToRecentlyDeletedDialog'
import SourceRow, { SourceRowAction } from './SourceRow'
import FileTokensDialog from './FileTokensDialog'

const PAGE_SIZE = 50

type OpenDialog = {
  action: Exclude<SourceRowAction, 'share' | 'removeFromFolder'>
  fileId: number
}

interface SourceListProps {
  files: MyFile[]
  emptyState: ReactNode
  /** Set when listing a folder, so rows can be removed from it. */
  folderId?: number
  allowPages?: boolean
  resetPageKey?: string
}

const SourceList = ({
  files,
  emptyState,
  folderId,
  allowPages = false,
  resetPageKey,
}: SourceListProps) => {
  const dispatch = useAppDispatch()
  const { loading, error, selectedItems } = useAppSelector(
    (state) => state.files
  )
  // The slice's loading and error flags are shared by every file request, so
  // they only describe this list while the library itself is still empty.
  const libraryEmpty = useAppSelector(selectLibraryFiles).length === 0
  const allTags = useAppSelector((state) => state.tags.tags)
  const foldersByFile = useAppSelector(selectFoldersByFileId)
  const contentMatches = useAppSelector(selectContentMatches)
  const isSyftboxUser = useAppSelector(
    (state) => state.user.user?.isSyftboxFileStorage ?? false
  )
  const selectDescriptionId = useId()
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [pageSize, setPageSize] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const pageCount = pageSize ? Math.ceil(files.length / pageSize) : 0
  useEffect(() => setPage(1), [resetPageKey])
  useEffect(() => {
    if (pageSize) setPage((current) => Math.min(current, pageCount || 1))
  }, [pageSize, pageCount])
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  // Dialogs read the live file so status updates reach an open dialog.
  const dialogFile = dialog
    ? files.find((file) => file.id === dialog.fileId)
    : undefined

  if (files.length === 0) {
    if (libraryEmpty && loading) {
      return (
        <div className='flex flex-col gap-2' aria-busy='true'>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className='h-11 w-full' />
          ))}
        </div>
      )
    }
    if (libraryEmpty && error) {
      return (
        <div className='flex flex-col items-center gap-3 rounded-lg border border-border p-8 text-center'>
          <p className='text-sm text-muted-foreground'>
            Your sources could not be loaded.
          </p>
          <Button
            variant='outline'
            size='sm'
            onClick={() => dispatch(getFiles())}
          >
            Try again
          </Button>
        </div>
      )
    }
    return emptyState
  }

  const currentPage = Math.min(page, pageCount || 1)
  const visibleFiles = pageSize
    ? files.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : files.slice(0, visibleCount)
  const allSelected = files.every((file) => selectedItems.includes(file.id))
  const someSelected = files.some((file) => selectedItems.includes(file.id))
  const listedIds = new Set(files.map((file) => file.id))
  const outsideCount = new Set(selectedItems.filter((id) => !listedIds.has(id)))
    .size
  const hiddenCount = files.length - visibleFiles.length

  const removeFromFolder = async (file: MyFile) => {
    if (folderId === undefined) return
    try {
      await dispatch(
        removeFileFromFolder({ fileId: file.id, folderId })
      ).unwrap()
      dispatch(getFolders())
    } catch {
      toast.error(`Couldn't remove ${file.name} from the folder.`)
    }
  }

  const handleAction = (action: SourceRowAction, file: MyFile) => {
    switch (action) {
      case 'share':
        dispatch(openShareModal({ id: file.id, name: file.name }))
        break
      case 'removeFromFolder':
        removeFromFolder(file)
        break
      default:
        setDialog({ action, fileId: file.id })
    }
  }

  const removeTag = async (file: MyFile, tagId: number) => {
    try {
      await dispatch(
        bulkUntagFiles({ fileIds: [file.id], tagIds: [tagId] })
      ).unwrap()
    } catch {
      toast.error(`Couldn't remove the tag from ${file.name}.`)
    }
  }

  const closeDialog = () => setDialog(null)

  return (
    <div className='flex flex-col'>
      <div className='flex items-center gap-3 px-3 pb-2 text-xs text-muted-foreground'>
        <Checkbox
          className='shrink-0'
          aria-describedby={selectDescriptionId}
          aria-label={`Select all ${files.length} ${files.length === 1 ? 'source' : 'sources'} in this list`}
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) =>
            dispatch(
              setSelectedItems(
                checked === true
                  ? [...new Set([...selectedItems, ...listedIds])]
                  : selectedItems.filter((id) => !listedIds.has(id))
              )
            )
          }
        />
        <span id={selectDescriptionId} className='min-w-0 break-words'>
          Select all {files.length} {files.length === 1 ? 'source' : 'sources'}{' '}
          in this list
          {hiddenCount > 0 &&
            (pageSize
              ? ` (${hiddenCount} not on this page)`
              : ` (${hiddenCount} behind Show more)`)}
          {outsideCount > 0 && ` · ${outsideCount} selected outside this list`}
        </span>
      </div>
      {allowPages && (
        <label className='flex flex-wrap items-center gap-2 px-3 pb-2 text-xs text-muted-foreground'>
          Show loaded sources
          <select
            aria-label='Show loaded sources'
            value={pageSize ?? 'more'}
            onChange={(event) => {
              const value = event.target.value
              setPageSize(value === 'more' ? null : Number(value))
              setPage(1)
            }}
            className='max-w-full rounded-md border border-input bg-background px-2 py-1 text-foreground'
          >
            <option value='more'>Show more</option>
            <option value='5'>5 per page</option>
            <option value='10'>10 per page</option>
            <option value='20'>20 per page</option>
          </select>
        </label>
      )}
      <ul className='divide-y divide-border rounded-lg border border-border bg-background'>
        {visibleFiles.map((file) => (
          <SourceRow
            key={file.id}
            file={file}
            folders={foldersByFile.get(file.id) ?? []}
            match={contentMatches.get(file.id)}
            allTags={allTags}
            selected={selectedItems.includes(file.id)}
            canShare={isSyftboxUser}
            canRemoveFromFolder={folderId !== undefined}
            onSelectedChange={(id, selected) =>
              dispatch(selected ? addSelectedItem(id) : removeSelectedItem(id))
            }
            onAction={handleAction}
            onRemoveTag={removeTag}
          />
        ))}
      </ul>
      {pageSize && pageCount > 1 && (
        <div
          className='mt-2 flex flex-wrap items-center justify-center gap-2'
          aria-label='Loaded source pages'
        >
          <Button
            variant='outline'
            size='sm'
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </Button>
          <span aria-live='polite' className='text-xs text-muted-foreground'>
            Page {currentPage} of {pageCount} (loaded sources)
          </span>
          <Button
            variant='outline'
            size='sm'
            disabled={currentPage === pageCount}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </Button>
        </div>
      )}
      {!pageSize && files.length > visibleCount && (
        <Button
          variant='ghost'
          size='sm'
          className='mt-2 self-center'
          onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
        >
          Show {Math.min(PAGE_SIZE, files.length - visibleCount)} more
        </Button>
      )}

      <FileViewerModal
        isOpen={dialog?.action === 'view' && !!dialogFile}
        onClose={closeDialog}
        fileId={dialogFile?.id ?? null}
        fileName={dialogFile?.name ?? ''}
        fileType={dialogFile?.fileType ?? ''}
        fileStatus={dialogFile?.status}
      />
      <FileTagModal
        isOpen={dialog?.action === 'tag' && !!dialogFile}
        onClose={closeDialog}
        fileId={dialogFile?.id ?? null}
        fileName={dialogFile?.name ?? ''}
        existingTags={dialogFile?.tags ?? []}
      />
      {dialog?.action === 'reprocess' && dialogFile && (
        <FileReprocessingDialog
          key={dialogFile.id}
          file={dialogFile}
          onClose={closeDialog}
        />
      )}
      <MoveToRecentlyDeletedDialog
        files={dialog?.action === 'delete' && dialogFile ? [dialogFile] : null}
        onClose={closeDialog}
      />
      <FileTokensDialog
        file={dialog?.action === 'tokens' ? (dialogFile ?? null) : null}
        onClose={closeDialog}
      />
      <OcrApprovalDialog
        file={dialog?.action === 'reviewOcr' ? (dialogFile ?? null) : null}
        onClose={closeDialog}
      />
    </div>
  )
}

export default SourceList
