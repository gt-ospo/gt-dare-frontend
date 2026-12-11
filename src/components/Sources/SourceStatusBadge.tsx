import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { MyFile } from '@/redux/types/files'
import { FileStatus } from '@/utils/constants/file'
import { getStatusDisplay } from '@/utils/constants/files'

interface SourceStatusBadgeProps {
  file: MyFile
}

const SourceStatusBadge = ({ file }: SourceStatusBadgeProps) => {
  let status: ReactNode = null
  const detail = file.errorMessage?.trim()
  const warningLabel = detail?.includes('You exceeded your current quota')
    ? 'Processed with warnings: OpenAI quota exceeded. Please check your billing details.'
    : detail?.includes('Error generating batch embeddings')
      ? 'Processed with warnings: Failed to generate embeddings. Check API limits.'
      : detail?.includes('Error reading file content')
        ? 'Processed with warnings: Unable to read file content. Check file format.'
        : 'Processed with warnings'
  const indexWarning =
    'Document search may be unavailable. Reprocess using Basic to restore it.'
  const hasOcrAction =
    file.ocr?.status === 'awaiting_approval' || file.ocr?.status === 'partial'
  const hasFailedFigures =
    !!file.failedImageCount && file.status !== FileStatus.PROCESSING
  const hasProcessedWarning =
    file.status === FileStatus.PROCESSED &&
    !!detail &&
    !file.spinIndexUnavailable

  if (
    file.status !== FileStatus.PROCESSED ||
    (!hasOcrAction &&
      !hasFailedFigures &&
      !hasProcessedWarning &&
      !file.spinIndexUnavailable)
  ) {
    let safeExplanation: string | undefined
    if (file.status === FileStatus.FAILED) {
      if (detail?.includes('You exceeded your current quota')) {
        safeExplanation =
          'OpenAI quota exceeded. Please check your billing details.'
      } else if (detail?.includes('Error generating batch embeddings')) {
        safeExplanation = 'Failed to generate embeddings. Check API limits.'
      } else if (detail?.includes('Error reading file content')) {
        safeExplanation = 'Unable to read file content. Check file format.'
      } else {
        safeExplanation =
          'The file could not be processed. Try reprocessing or contact support.'
      }
    } else if (file.status === FileStatus.NEEDS_OCR) {
      safeExplanation =
        'Scanned pages need transcription before they can be searched.'
    }
    status = getStatusDisplay(
      file.status,
      safeExplanation,
      file.processingStage
    )
  }

  return (
    <>
      {status}
      {hasOcrAction && (
        <Badge variant='yellow'>
          {file.ocr?.status === 'partial'
            ? 'Transcription paused'
            : 'Transcription needs approval'}
        </Badge>
      )}
      {hasFailedFigures && (
        <Badge
          variant='yellow'
          title={`${file.failedImageCount} figure descriptions failed`}
        >
          {file.failedImageCount}{' '}
          {file.failedImageCount === 1 ? 'figure' : 'figures'} failed
        </Badge>
      )}
      {hasProcessedWarning && (
        <Badge
          variant='yellow'
          className='max-w-full [overflow-wrap:anywhere] whitespace-normal'
        >
          {warningLabel}
        </Badge>
      )}
      {file.spinIndexUnavailable && (
        <Badge
          variant='red'
          role='status'
          className='max-w-full rounded-md text-left font-normal [overflow-wrap:anywhere] whitespace-normal'
        >
          {indexWarning}
        </Badge>
      )}
    </>
  )
}

export default SourceStatusBadge
