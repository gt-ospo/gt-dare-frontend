import { useLayoutEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { retainListedSelection } from '@/redux/fileSlice'
import { SourceLocation } from '@/redux/types/files'
import { useSourceFiles } from '@/hooks/useSourceFiles'
import FolderActionsMenu from './FolderActionsMenu'
import SourceList from './SourceList'
import { getFromLocalStorage, saveToLocalStorage } from '@/utils/localStorage'
import { SortDirectionEnum } from '@/utils/constants/sort'
import {
  DEFAULT_SOURCE_SORT,
  parseSourceSort,
  SORT_COLUMNS,
  sortSourceFiles,
  SourceSort,
  SourceSortColumn,
} from './sourceSort'

type ListLocation = Extract<
  SourceLocation,
  { kind: 'all' | 'tagged' | 'unfiled' | 'attention' | 'folder' }
>

const TITLES: Record<Exclude<ListLocation['kind'], 'folder'>, string> = {
  all: 'All sources',
  tagged: 'Tagged files',
  unfiled: 'Unfiled',
  attention: 'Needs attention',
}

const EMPTY_MESSAGES: Record<ListLocation['kind'], string> = {
  all: 'No sources match these filters.',
  tagged: 'No tagged files match this view.',
  unfiled: 'Every file is in a folder.',
  attention: 'Nothing needs your attention.',
  folder: 'This folder is empty. Select files elsewhere and add them here.',
}

interface SourcesListViewProps {
  location: ListLocation
  goTo: (location: SourceLocation) => void
}

const SourcesListView = ({ location, goTo }: SourcesListViewProps) => {
  const dispatch = useAppDispatch()
  const files = useSourceFiles(location)
  const userId = useAppSelector((state) => state.user.user?.id)
  const tags = useAppSelector((state) => state.tags.tags)
  const { searchQuery, selectedTags, mediaTypeFilter } = useAppSelector(
    (state) => state.files
  )
  const storageKey = `dare_sources_sort_v1_${userId ?? 'anonymous'}`
  const [savedChoice, setSavedChoice] = useState<{
    key: string
    value: SourceSort
  } | null>(null)
  const storedSort = useMemo(
    () => parseSourceSort(getFromLocalStorage(storageKey, DEFAULT_SOURCE_SORT)),
    [storageKey]
  )
  const sort = savedChoice?.key === storageKey ? savedChoice.value : storedSort
  const sortedFiles = useMemo(
    () => sortSourceFiles(files, sort, tags),
    [files, sort, tags]
  )
  const changeSort = (next: SourceSort) => {
    setSavedChoice({ key: storageKey, value: next })
    saveToLocalStorage(storageKey, next)
  }
  const folder = useAppSelector((state) =>
    location.kind === 'folder'
      ? state.files.folders.find((f) => f.id === location.folderId)
      : undefined
  )
  const loading = useAppSelector((state) => state.files.loading)
  const hasSelection = useAppSelector(
    (state) => state.files.selectedItems.length > 0
  )

  // Removing a final tag hides the row but must keep selections on other pages.
  useLayoutEffect(() => {
    if (location.kind === 'tagged' && hasSelection) {
      dispatch(retainListedSelection(files.map((file) => file.id)))
    }
  }, [dispatch, files, hasSelection, location.kind])

  if (location.kind === 'folder' && !folder && !loading) {
    return (
      <div className='flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-10 text-center'>
        <p className='text-sm text-muted-foreground'>
          This folder no longer exists.
        </p>
        <Button
          variant='outline'
          size='sm'
          onClick={() => goTo({ kind: 'home' })}
        >
          Back to Sources
        </Button>
      </div>
    )
  }

  const title =
    location.kind === 'folder'
      ? (folder?.name ?? 'Folder')
      : TITLES[location.kind]

  return (
    <div className='flex flex-col gap-3'>
      <div className='flex items-center gap-1 text-sm'>
        <button
          type='button'
          onClick={() => goTo({ kind: 'home' })}
          className='rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
        >
          Sources
        </button>
        <ChevronRight className='h-4 w-4 text-muted-foreground' />
        <h2 className='font-medium'>{title}</h2>
        {folder && (
          <FolderActionsMenu
            folder={folder}
            onDeleted={() => goTo({ kind: 'home' })}
          />
        )}
      </div>
      <div className='flex flex-wrap items-center gap-2 text-sm'>
        <label htmlFor='sources-sort-column'>Sort loaded sources</label>
        <select
          id='sources-sort-column'
          value={sort.column}
          onChange={(event) =>
            changeSort({
              column: event.target.value as SourceSortColumn,
              direction: SortDirectionEnum.ASC,
            })
          }
          className='rounded-md border border-input bg-background px-2 py-1'
        >
          {SORT_COLUMNS.map((column) => (
            <option key={column} value={column}>
              {column}
            </option>
          ))}
        </select>
        <select
          aria-label='Sort direction'
          value={sort.direction}
          onChange={(event) =>
            changeSort({
              ...sort,
              direction: event.target.value as SortDirectionEnum,
            })
          }
          className='rounded-md border border-input bg-background px-2 py-1'
        >
          <option value={SortDirectionEnum.ASC}>Ascending</option>
          <option value={SortDirectionEnum.DESC}>Descending</option>
        </select>
      </div>
      <SourceList
        allowPages
        resetPageKey={JSON.stringify([
          searchQuery,
          selectedTags,
          mediaTypeFilter,
          sort.column,
          sort.direction,
        ])}
        // A new location starts from the first page.
        key={location.kind === 'folder' ? location.folderId : location.kind}
        files={sortedFiles}
        folderId={folder?.id}
        emptyState={
          <p className='rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground'>
            {EMPTY_MESSAGES[location.kind]}
          </p>
        }
      />
    </div>
  )
}

export default SourcesListView
