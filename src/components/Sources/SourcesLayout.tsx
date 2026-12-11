import { useEffect, useState } from 'react'
import FileStatusPoller from '@/components/FileManager/FileStatusPoller'
import FileUploadModal from '@/components/FileManager/FileUploadModal'
import MoveFilesModal from '@/components/FileManager/MoveFilesModal'
import ShareFileModal from '@/components/FileManager/ShareFileModal'
import SharedFilesTable from '@/components/FileManager/SharedFilesTable'
import SharedLibraries from '@/components/FileManager/SharedLibraries'
import FolderModal from '@/components/FolderManager/FolderModal'
import FolderUploadModal from '@/components/FolderManager/FolderUploadModal'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import {
  createFolder,
  getDeletedFiles,
  getFiles,
  getFolders,
  getSharedFiles,
} from '@/redux/asyncThunks/file'
import { getTags } from '@/redux/asyncThunks/tag'
import { openMoveModal } from '@/redux/fileSlice'
import { SourceLocation } from '@/redux/types/files'
import { useSourceLocation } from '@/hooks/useSourceLocation'
import BulkActionBar from './BulkActionBar'
import RecentlyDeleted from './RecentlyDeleted'
import SourcesHome from './SourcesHome'
import SourcesListView from './SourcesListView'
import SourcesNav from './SourcesNav'
import SourcesToolbar from './SourcesToolbar'
import IncompleteSourcesNotice from './IncompleteSourcesNotice'
import OcrAttentionSummary from './OcrAttentionSummary'

const ALL: SourceLocation = { kind: 'all' }

const SourcesLayout = () => {
  const dispatch = useAppDispatch()
  const { location, goTo } = useSourceLocation()
  const { searchQuery, selectedTags, mediaTypeFilter } = useAppSelector(
    (state) => state.files
  )
  const isSyftboxUser = useAppSelector(
    (state) => state.user.user?.isSyftboxFileStorage ?? false
  )
  const { filesRefreshFailed, foldersRefreshFailed } = useAppSelector(
    (state) => state.files
  )
  const [organizeMode, setOrganizeMode] = useState<'add' | 'move'>('add')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [uploadingFolder, setUploadingFolder] = useState(false)

  useEffect(() => {
    dispatch(getFiles())
    dispatch(getFolders())
    dispatch(getTags())
    dispatch(getDeletedFiles())
    if (isSyftboxUser) dispatch(getSharedFiles())
  }, [dispatch, isSyftboxUser])

  const filtering =
    searchQuery.trim() !== '' ||
    selectedTags.length > 0 ||
    mediaTypeFilter !== 'all'
  // Filtering from Home searches the whole library.
  const browsing = location.kind === 'home' && filtering ? ALL : location
  const showToolbar = !['libraries', 'shared', 'deleted'].includes(
    browsing.kind
  )

  const renderContent = () => {
    switch (browsing.kind) {
      case 'home':
        return (
          <SourcesHome
            goTo={goTo}
            onNewFolder={() => setCreatingFolder(true)}
          />
        )
      case 'libraries':
        return <SharedLibraries />
      case 'shared':
        return <SharedFilesTable />
      case 'deleted':
        return <RecentlyDeleted />
      default:
        return <SourcesListView location={browsing} goTo={goTo} />
    }
  }

  return (
    <div className='flex grow flex-col gap-6 overflow-auto px-4 py-6 md:flex-row md:px-10'>
      <SourcesNav
        location={location}
        goTo={goTo}
        onNewFolder={() => setCreatingFolder(true)}
      />
      <div className='flex min-w-0 grow flex-col gap-5'>
        {showToolbar && (
          <SourcesToolbar onUploadFolder={() => setUploadingFolder(true)} />
        )}
        {(filesRefreshFailed || foldersRefreshFailed) && (
          <div role='alert' className='rounded-md border p-3 text-sm'>
            Some items may be out of date.{' '}
            <button
              type='button'
              className='underline'
              onClick={() => {
                if (filesRefreshFailed) dispatch(getFiles())
                if (foldersRefreshFailed) dispatch(getFolders())
              }}
            >
              Retry loading
            </button>
          </div>
        )}
        {showToolbar && <IncompleteSourcesNotice />}
        {showToolbar && <OcrAttentionSummary />}
        {renderContent()}
        <BulkActionBar
          sourceFolderId={browsing.kind === 'folder' ? browsing.folderId : null}
          onOrganize={(mode) => {
            setOrganizeMode(mode)
            dispatch(openMoveModal())
          }}
        />
      </div>

      <FileUploadModal />
      <FileStatusPoller />
      <MoveFilesModal
        sourceFolderId={
          organizeMode === 'move' && browsing.kind === 'folder'
            ? browsing.folderId
            : null
        }
        locationKey={JSON.stringify(browsing)}
      />
      {isSyftboxUser && <ShareFileModal />}
      <FolderModal
        isOpen={creatingFolder}
        onClose={() => setCreatingFolder(false)}
        onCreateFolder={(name) => dispatch(createFolder(name))}
      />
      <FolderUploadModal
        isOpen={uploadingFolder}
        onClose={() => setUploadingFolder(false)}
      />
    </div>
  )
}

export default SourcesLayout
