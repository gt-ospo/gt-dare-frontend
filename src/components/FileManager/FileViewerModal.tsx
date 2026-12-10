import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog'
import { Button } from '../ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { FileText, AlertCircle, Download, ExternalLink } from 'lucide-react'
import axios from 'axios'
import { config } from '../../config/environment'
import FileStructurePanel from './FileStructurePanel'
import FileProcessingJourneyPanel from './FileProcessingJourneyPanel'
import FileMapPanel from './FileMapPanel'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { fetchFileViewerCapabilities } from '@/redux/asyncThunks/file'

import { getSpreadsheetFormat } from '@/utils/spreadsheet/protocol'
import SpreadsheetPreview from './SpreadsheetPreview'

interface FileViewerModalProps {
  isOpen: boolean
  onClose: () => void
  fileId: number | null
  fileName: string
  fileType?: string
}

/**
 * Modal component for viewing files (PDF, TXT, DOCX) with proper authentication.
 * Uses blob URLs for secure file display in iframe.
 *
 * The Structure tab shows the parsed document model behind the file. Metadata
 * explains how the file moved through parsing, vision, embeddings, and search.
 */
const FileViewerModal = ({
  isOpen,
  onClose,
  fileId,
  fileName,
  fileType,
}: FileViewerModalProps) => {
  const dispatch = useAppDispatch()
  const capabilities = useAppSelector((state) =>
    fileId === null ? undefined : state.files.viewerCapabilities[fileId]
  )

  useEffect(() => {
    if (isOpen && fileId !== null) {
      const request = dispatch(fetchFileViewerCapabilities(fileId))
      return () => request.abort()
    }
  }, [dispatch, isOpen, fileId])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadedFile, setLoadedFile] = useState<{
    id: number
    blob: Blob
    url: string
  } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const currentFile = loadedFile?.id === fileId ? loadedFile : null
  const blobUrl = currentFile?.url
  const [tab, setTab] = useState('document')
  const [page, setPage] = useState<number | null>(null)

  /**
   * Show a page of the document from the Structure tab.
   *
   * The page is carried as a `#page=` fragment on the blob URL, which the
   * browser's built-in PDF viewer honours. Keying the iframe on it forces a
   * remount, since changing only the fragment would not reload the frame.
   */
  const openPage = (pageNo: number) => {
    setPage(pageNo)
    setTab('document')
  }

  /**
   * Fetches file from backend using authenticated request and converts to blob URL
   */
  useEffect(() => {
    if (!isOpen || fileId === null) return
    const controller = new AbortController()
    let url: string | undefined
    setLoading(true)
    setError(null)
    setLoadedFile(null)
    const fetchFileAsBlob = async () => {
      try {
        const token = localStorage.getItem('token')

        const response = await axios<Blob>({
          signal: controller.signal,
          url: `${config.apiUrl}/api/files/${fileId}/view/`,
          method: 'GET',
          responseType: 'blob',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (controller.signal.aborted) return
        url = URL.createObjectURL(response.data)
        setLoadedFile({ id: fileId, blob: response.data, url })
        setLoading(false)
      } catch (err: unknown) {
        if (controller.signal.aborted) return
        console.error('File fetch error:', err)

        let errorMessage = 'Failed to load file'
        if (axios.isAxiosError(err)) {
          if (err.response?.status === 401) {
            errorMessage =
              'Authentication expired. Please log in again to view files.'
          } else if (err.response?.data) {
            try {
              errorMessage =
                err.response.data.detail ||
                err.response.data.error ||
                errorMessage
            } catch {
              errorMessage = err.message || errorMessage
            }
          } else {
            errorMessage = err.message || errorMessage
          }
        } else {
          errorMessage = err instanceof Error ? err.message : errorMessage
        }

        setError(errorMessage)
        setLoading(false)
      }
    }
    void fetchFileAsBlob()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [isOpen, fileId, attempt])

  const handleClose = () => {
    setLoadedFile(null)
    setError(null)
    setLoading(false)
    setTab('document')
    setPage(null)
    onClose()
  }

  const handleIframeLoad = () => {
    setLoading(false)
  }

  const handleIframeError = () => {
    setError('Failed to load file. The file may not be supported for preview.')
    setLoading(false)
  }

  const openInNewTab = () => {
    if (blobUrl) {
      window.open(blobUrl, '_blank')
    }
  }

  const downloadFile = () => {
    if (blobUrl) {
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  const renderFileViewer = () => {
    if (!currentFile || !blobUrl) return null
    const spreadsheetFormat = getSpreadsheetFormat(fileName)

    return (
      <div className='flex h-full min-h-0 flex-col gap-2'>
        {/* Action buttons */}
        <div className='flex shrink-0 justify-end gap-2'>
          <Button
            variant='outline'
            size='sm'
            onClick={openInNewTab}
            className='bg-card/90 backdrop-blur-xs'
          >
            <ExternalLink className='mr-2 h-4 w-4' />
            Open in New Tab
          </Button>
          <Button
            variant='outline'
            size='sm'
            onClick={downloadFile}
            className='bg-card/90 backdrop-blur-xs'
          >
            <Download className='mr-2 h-4 w-4' />
            Download
          </Button>
        </div>

        {/* File viewer */}
        {spreadsheetFormat ? (
          <SpreadsheetPreview
            blob={currentFile.blob}
            format={spreadsheetFormat}
          />
        ) : (
          <iframe
            key={page ?? 'all'}
            src={page ? `${blobUrl}#page=${page}` : blobUrl}
            className='min-h-0 w-full flex-1 rounded-md border-0'
            title={fileName}
            onLoad={handleIframeLoad}
            onError={handleIframeError}
          />
        )}
      </div>
    )
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className='flex items-center justify-center py-12'>
          <div className='h-8 w-8 animate-spin rounded-full border-b-2 border-primary'></div>
          <span className='ml-3 text-muted-foreground'>Loading file...</span>
        </div>
      )
    }

    if (error) {
      return (
        <div className='flex flex-col items-center justify-center space-y-4 py-12'>
          <AlertCircle className='h-12 w-12 text-red-500' />
          <div className='text-center'>
            <p className='font-medium text-red-600'>Error loading file</p>
            <p className='mb-4 text-sm text-muted-foreground'>{error}</p>
            <div className='flex space-x-2'>
              <>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setAttempt((previous) => previous + 1)}
                >
                  Try Again
                </Button>
                <Button variant='outline' size='sm' onClick={openInNewTab}>
                  <ExternalLink className='mr-2 h-4 w-4' />
                  Open in New Tab
                </Button>
              </>
            </div>
          </div>
        </div>
      )
    }

    return renderFileViewer()
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className='max-h-[90vh] max-w-6xl overflow-hidden'>
        <DialogHeader className='flex flex-row items-center justify-between'>
          <DialogTitle className='truncate pr-4 text-lg font-semibold'>
            <div className='flex items-center space-x-2'>
              <FileText className='h-5 w-5' />
              <span>{fileName || 'File Viewer'}</span>
              {fileType && (
                <span className='rounded-sm bg-muted px-2 py-1 text-sm text-muted-foreground'>
                  {fileType.toUpperCase()}
                </span>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={
            (tab === 'structure' && !capabilities?.structure) ||
            (tab === 'map' && !capabilities?.map)
              ? 'document'
              : tab
          }
          onValueChange={setTab}
          className='flex h-[70vh] flex-1 flex-col'
        >
          <TabsList className='self-start'>
            <TabsTrigger value='document'>Document</TabsTrigger>
            {capabilities?.structure && (
              <TabsTrigger value='structure'>Structure</TabsTrigger>
            )}
            {capabilities?.map && <TabsTrigger value='map'>Map</TabsTrigger>}
            <TabsTrigger value='metadata'>Metadata</TabsTrigger>
          </TabsList>

          <TabsContent
            value='document'
            className='mt-3 flex-1 overflow-hidden data-[state=inactive]:hidden'
          >
            {renderContent()}
          </TabsContent>

          {capabilities?.structure && (
            <TabsContent
              value='structure'
              className='mt-3 flex-1 overflow-y-auto data-[state=inactive]:hidden'
            >
              <FileStructurePanel fileId={fileId} onOpenPage={openPage} />
            </TabsContent>
          )}

          {capabilities?.map && (
            <TabsContent
              value='map'
              className='mt-3 flex-1 overflow-hidden data-[state=inactive]:hidden'
            >
              <FileMapPanel fileId={fileId} onOpenPage={openPage} />
            </TabsContent>
          )}

          <TabsContent
            value='metadata'
            className='mt-3 flex-1 overflow-y-auto data-[state=inactive]:hidden'
          >
            <FileProcessingJourneyPanel fileId={fileId} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

export default FileViewerModal
