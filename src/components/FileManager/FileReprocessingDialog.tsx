import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { fetchVisionModels, reprocessFile } from '@/redux/asyncThunks/file'
import { MyFile } from '@/redux/types/files'
import {
  DocumentProcessingMode,
  DocumentReprocessingAction,
  FileStatus,
} from '@/utils/constants/file'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import DocumentProcessingSelect from './DocumentProcessingSelect'
import VisionModelSelect from './VisionModelSelect'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { Label } from '@/components/ui/label'

interface Props {
  file: MyFile
  onClose: () => void
}

const reprocessingErrorMessage = (error: string) => {
  // Older backend responses can still recommend a SPIN upload.
  if (
    error.startsWith("This document's saved SPIN connection is unavailable.")
  ) {
    return "This document's saved SPIN connection is unavailable. Contact support for help with the original connection. Upload the original file again to create a separate IBM Granite document."
  }
  switch (error) {
    case 'Only documents with a stored original can be reprocessed.':
    case 'Advanced reprocessing is not yet available for SPIN-indexed documents. Your existing document and search index are unchanged. You can reprocess it using Basic or upload a new document.':
    case 'That model is not available for vision in your active wallet.':
    case 'Could not queue reprocessing. Please try again.':
      return error
    case 'This file already has processing in progress.':
      return 'This file already has processing in progress.'
    case 'This file has no failed image descriptions to retry.':
      return 'This file has no failed image descriptions to retry.'
    case 'Reprocess this older document with Advanced before retrying images.':
      return 'Reprocess this older document with Advanced before retrying images.'
    default:
      return 'Could not start reprocessing. Try again or contact support.'
  }
}

const runCopy = (file: MyFile) =>
  // A document dropped into a chat has no index yet: this run creates it.
  file.status === FileStatus.STORED
    ? {
        title: 'Index for search',
        description: `Index ${file.name} so chats can search it, not only read it in full.`,
        cost: 'Indexing generates embeddings.',
        action: 'Index document',
      }
    : {
        title: 'Reprocess document',
        description: file.spinIndexUnavailable
          ? `Use the stored original of ${file.name}. Its search index may be unavailable. Successful reprocessing may restore search.`
          : `Use the stored original of ${file.name}. Its existing search index stays available until a replacement is ready.`,
        cost: 'Reprocessing generates embeddings again.',
        action: 'Reprocess document',
      }

export default function FileReprocessingDialog({ file, onClose }: Props) {
  const dispatch = useAppDispatch()
  const enableOcr = useFeatureFlag('enableOcr', true)
  const spinDocument =
    !!file.embeddingModel && file.embeddingModel !== 'granite'
  const [mode, setMode] = useState(
    spinDocument
      ? DocumentProcessingMode.Basic
      : (file.processingMode ?? DocumentProcessingMode.Advanced)
  )
  const [modelIdentifier, setModelIdentifier] = useState('')
  const { visionModels, visionModelsError } = useAppSelector(
    (state) => state.files
  )
  useEffect(() => {
    if (enableOcr && !spinDocument) dispatch(fetchVisionModels())
  }, [dispatch, enableOcr, spinDocument])
  const selectedIdentifier = modelIdentifier || visionModels?.selected || ''
  const hasModel = !!visionModels?.models.some(
    (model) => model.identifier === selectedIdentifier
  )
  const request = useAppSelector(
    (state) => state.files.reprocessingRequests[file.id]
  )
  const busy = request?.pending ?? false
  const copy = runCopy(file)
  const error = request?.error
  const submit = async (action: DocumentReprocessingAction) => {
    const result = await dispatch(
      reprocessFile({
        fileId: file.id,
        action,
        ...(enableOcr &&
        (action === DocumentReprocessingAction.RetryImages ||
          mode === DocumentProcessingMode.Advanced)
          ? { modelIdentifier: selectedIdentifier }
          : {}),
        ...(action === DocumentReprocessingAction.Reparse
          ? { processingMode: mode }
          : {}),
      })
    )
    if (reprocessFile.fulfilled.match(result)) onClose()
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {!spinDocument && (
          <DocumentProcessingSelect
            legend='Processing mode'
            value={mode}
            onChange={setMode}
            disabled={busy}
          />
        )}
        {spinDocument && (
          <p className='text-sm text-muted-foreground'>
            This document will use its original SPIN search model (
            {file.embeddingModel}) and your existing SPIN connection.
            Reprocessing uses your SPIN allowance. This document supports Basic
            reprocessing only.
            {!error &&
              ' If the original connection is unavailable, contact support or upload a separate copy with IBM Granite.'}
          </p>
        )}
        {enableOcr &&
          !spinDocument &&
          (mode === DocumentProcessingMode.Advanced ||
            !!file.failedImageCount) && (
            <div className='space-y-2'>
              <Label htmlFor='reprocess-vision-model'>
                Vision model for this run
              </Label>
              <VisionModelSelect
                id='reprocess-vision-model'
                models={visionModels?.models ?? []}
                value={selectedIdentifier}
                onChange={setModelIdentifier}
                disabled={busy || !visionModels || !!visionModelsError}
              />
              <p className='text-xs text-muted-foreground'>
                Used for scanned pages and figure descriptions during Advanced
                reprocessing, or for failed image descriptions when retrying.
                Applies only to this run; your upload default stays unchanged.
              </p>
              {visionModelsError ? (
                <div role='alert' className='text-sm text-destructive'>
                  Could not load vision models. Try reloading or contact
                  support.
                  <Button
                    variant='link'
                    disabled={busy}
                    onClick={() => dispatch(fetchVisionModels())}
                  >
                    Reload models
                  </Button>
                </div>
              ) : !visionModels ? (
                <p role='status' className='text-sm text-muted-foreground'>
                  Loading vision models…
                </p>
              ) : visionModels.models.length === 0 ? (
                <p role='status' className='text-sm text-muted-foreground'>
                  No vision models are available in your active wallet.
                </p>
              ) : null}
            </div>
          )}
        <p className='text-sm text-muted-foreground'>
          {copy.cost}
          {enableOcr &&
            !spinDocument &&
            ' Advanced may also use paid vision calls through your selected wallet. Scanned-page approval limits still apply.'}
        </p>
        {enableOcr && !spinDocument && !!file.failedImageCount && (
          <div className='space-y-2 rounded-md border p-3'>
            <p className='text-sm'>
              {file.failedImageCount} image descriptions failed. Retry those
              images while preserving successful descriptions and the current
              processing mode.
            </p>
            <Button
              variant='outline'
              disabled={busy || !hasModel || !!visionModelsError}
              onClick={() => submit(DocumentReprocessingAction.RetryImages)}
            >
              Retry failed image descriptions
            </Button>
          </div>
        )}
        {error && (
          <p role='alert' className='text-sm text-destructive'>
            {reprocessingErrorMessage(error)}
          </p>
        )}
        <DialogFooter>
          <Button variant='outline' disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={
              busy ||
              (enableOcr &&
                mode === DocumentProcessingMode.Advanced &&
                (!hasModel || !!visionModelsError))
            }
            onClick={() => submit(DocumentReprocessingAction.Reparse)}
          >
            {busy ? 'Starting…' : copy.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
