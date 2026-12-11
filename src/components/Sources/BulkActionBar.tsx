import { useEffect, useMemo, useState } from 'react'
import { FolderInput, Tag as TagIcon, TagsIcon, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { bulkTagFiles, bulkUntagFiles } from '@/redux/asyncThunks/file'
import { clearSelectedItems } from '@/redux/fileSlice'
import { toast } from '@/utils/toast'
import MoveToRecentlyDeletedDialog from './MoveToRecentlyDeletedDialog'

const BulkActionBar = ({
  sourceFolderId,
  onOrganize,
}: {
  sourceFolderId: number | null
  onOrganize: (mode: 'add' | 'move') => void
}) => {
  const dispatch = useAppDispatch()
  const selectedItems = useAppSelector((state) => state.files.selectedItems)
  const tags = useAppSelector((state) => state.tags.tags)
  const files = useAppSelector((state) => state.files.files)
  const [tagging, setTagging] = useState(false)
  const [confirmationIds, setConfirmationIds] = useState<number[] | null>(null)
  const selectedIds = useMemo(
    () => [...new Set(selectedItems)],
    [selectedItems]
  )
  const count = selectedIds.length
  // Only tags some selected file carries can be removed.
  const selectedFiles = useMemo(() => {
    const selected = new Set(selectedIds)
    return files.filter((file) => selected.has(file.id))
  }, [files, selectedIds])
  const loadedIds = useMemo(
    () => new Set(files.map((file) => file.id)),
    [files]
  )
  const hasUnavailableSelection = selectedIds.some((id) => !loadedIds.has(id))
  const deleteFiles = useMemo(() => {
    const seen = new Set<number>()
    return selectedFiles.filter((file) => {
      if (seen.has(file.id)) return false
      seen.add(file.id)
      return true
    })
  }, [selectedFiles])
  const selectionMatchesConfirmation =
    confirmationIds !== null &&
    confirmationIds.length === selectedIds.length &&
    confirmationIds.every((id) => selectedIds.includes(id))
  useEffect(() => {
    if (
      confirmationIds &&
      (!selectionMatchesConfirmation || hasUnavailableSelection)
    ) {
      setConfirmationIds(null)
    }
  }, [confirmationIds, selectionMatchesConfirmation, hasUnavailableSelection])
  const selectedTags = useMemo(() => {
    const onSelection = new Set(selectedFiles.flatMap((file) => file.tags))
    return tags.filter((tag) => onSelection.has(tag.id))
  }, [selectedFiles, tags])

  if (count === 0) return null

  const handleUntag = async (tagId: number) => {
    setTagging(true)
    try {
      await dispatch(
        bulkUntagFiles({ fileIds: selectedItems, tagIds: [tagId] })
      ).unwrap()
    } catch {
      toast.error("Couldn't remove the tag.")
    } finally {
      setTagging(false)
    }
  }

  const handleTag = async (tagId: number) => {
    setTagging(true)
    try {
      await dispatch(
        bulkTagFiles({ fileIds: selectedItems, tagIds: [tagId] })
      ).unwrap()
    } catch {
      toast.error("Couldn't tag the selected files.")
    } finally {
      setTagging(false)
    }
  }

  return (
    <div
      role='toolbar'
      aria-label='Selected sources'
      className='sticky bottom-4 z-10 mx-auto flex items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 shadow-lg'
    >
      <span className='px-1 text-sm font-medium'>{count} selected</span>
      <Button variant='outline' size='sm' onClick={() => onOrganize('add')}>
        <FolderInput className='h-4 w-4' />
        Add to folder
      </Button>
      {sourceFolderId !== null && (
        <Button variant='outline' size='sm' onClick={() => onOrganize('move')}>
          <FolderInput className='h-4 w-4' />
          Move from this folder
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant='outline' size='sm' disabled={tagging}>
            <TagIcon className='h-4 w-4' />
            Add tag
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align='center'
          side='top'
          className='max-h-72 overflow-y-auto'
        >
          {tags.length === 0 ? (
            <p className='px-2 py-1.5 text-sm text-muted-foreground'>
              No tags yet. Add one from a file's menu.
            </p>
          ) : (
            tags.map((tag) => (
              <DropdownMenuItem key={tag.id} onClick={() => handleTag(tag.id)}>
                {tag.label}
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {selectedTags.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='outline' size='sm' disabled={tagging}>
              <TagsIcon className='h-4 w-4' />
              Remove tag
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align='center'
            side='top'
            className='max-h-72 overflow-y-auto'
          >
            {selectedTags.map((tag) => (
              <DropdownMenuItem
                key={tag.id}
                onClick={() => handleUntag(tag.id)}
              >
                {tag.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {hasUnavailableSelection && (
        <p
          id='bulk-delete-unavailable'
          role='status'
          className='max-w-64 text-sm text-muted-foreground'
        >
          Some selected sources are not in the current list. Clear selection and
          select them again.
        </p>
      )}
      <Button
        variant='outline'
        size='sm'
        className='text-destructive hover:text-destructive'
        disabled={hasUnavailableSelection}
        aria-describedby={
          hasUnavailableSelection ? 'bulk-delete-unavailable' : undefined
        }
        onClick={() => setConfirmationIds([...selectedIds])}
      >
        <Trash2 className='h-4 w-4' />
        Delete
      </Button>
      <Button
        variant='ghost'
        size='icon'
        aria-label='Clear selection'
        className='h-8 w-8'
        onClick={() => dispatch(clearSelectedItems())}
      >
        <X className='h-4 w-4' />
      </Button>
      <MoveToRecentlyDeletedDialog
        files={
          confirmationIds &&
          selectionMatchesConfirmation &&
          !hasUnavailableSelection
            ? deleteFiles
            : null
        }
        onClose={() => setConfirmationIds(null)}
      />
    </div>
  )
}

export default BulkActionBar
