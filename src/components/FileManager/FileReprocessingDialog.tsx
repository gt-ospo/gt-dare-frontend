import { useEffect, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { fetchVisionModels, reprocessFile } from '@/redux/asyncThunks/file'
import { MyFile } from '@/redux/types/files'
import {
  DocumentProcessingMode,
  DocumentReprocessingAction,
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
import { Label } from '@/components/ui/label'

interface Props {
  file: MyFile
  onClose: () => void
}

const reprocessingErrorMessage = (error: string) => {
  switch (error) {
    case "This document's saved SPIN connection is unavailable. Upload the original file again using your current SPIN connection.":
      return "This document's saved SPIN connection is unavailable. Upload the original file again using your current SPIN connection."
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

export default function FileReprocessingDialog({ file, onClose }: Props) {
  const dispatch = useAppDispatch()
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
    dispatch(fetchVisionModels())
  }, [dispatch])
  const selectedIdentifier = modelIdentifier || visionModels?.selected || ''
  const hasModel = !!visionModels?.models.some(
    (model) => model.identifier === selectedIdentifier
  )
  const request = useAppSelector(
    (state) => state.files.reprocessingRequests[file.id]
  )
  const busy = request?.pending ?? false
  const error = request?.error
  const submit = async (action: DocumentReprocessingAction) => {
    const result = await dispatch(
      reprocessFile({
        fileId: file.id,
        action,
        ...(action === DocumentReprocessingAction.RetryImages ||
        mode === DocumentProcessingMode.Advanced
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
          <DialogTitle>Reprocess document</DialogTitle>
          <DialogDescription>
            Use the stored original of {file.name}.{' '}
            {file.spinIndexUnavailable
              ? 'Its search index may be unavailable. Successful reprocessing may restore search.'
              : 'Its existing search index stays available until a replacement is ready.'}
          </DialogDescription>
        </DialogHeader>
        <DocumentProcessingSelect
          legend='Processing mode'
          value={mode}
          onChange={setMode}
          disabled={busy}
        />
        {spinDocument && (
          <p className='text-sm text-muted-foreground'>
            This document will use its original SPIN search model (
            {file.embeddingModel}) and your existing SPIN connection.
            Reprocessing uses your SPIN allowance. Choose Basic to reprocess;
            Advanced reprocessing is not available yet.
          </p>
        )}
        {(mode === DocumentProcessingMode.Advanced ||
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
                Could not load vision models. Try reloading or contact support.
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
          Reprocessing generates embeddings again. Advanced may also use paid
          vision calls through your selected wallet. Scanned-page approval
          limits still apply.
        </p>
        {!!file.failedImageCount && (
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
              (spinDocument && mode === DocumentProcessingMode.Advanced) ||
              (mode === DocumentProcessingMode.Advanced &&
                (!hasModel || !!visionModelsError))
            }
            onClick={() => submit(DocumentReprocessingAction.Reparse)}
          >
            {busy ? 'Starting…' : 'Reprocess document'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
