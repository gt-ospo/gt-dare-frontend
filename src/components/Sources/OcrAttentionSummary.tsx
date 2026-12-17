import { useEffect, useMemo, useState } from 'react'
import { ScanText } from 'lucide-react'
import OcrApprovalDialog from '@/components/FileManager/OcrApprovalDialog'
import { Button } from '@/components/ui/button'
import { useAppSelector } from '@/redux/hooks'
import { selectLibraryFiles } from '@/redux/fileSlice'
import type { MyFile } from '@/redux/types/files'
import { FileStatus } from '@/utils/constants/file'

// Do not invent counts when an older or incomplete response omits them.
const pageCount = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : null

const reportsNoRemaining = (file: MyFile): boolean => {
  if (file.ocr?.status !== 'partial') return false
  const detected = pageCount(file.ocr.detectedPages)
  const processed = pageCount(file.ocr.processedPages)
  return detected !== null && processed !== null && processed >= detected
}

const describeSource = (file: MyFile): string => {
  const plan = file.ocr
  const detected = pageCount(plan?.detectedPages)
  if (plan?.status === 'partial') {
    if (reportsNoRemaining(file)) {
      return `${file.name}: no remaining pages are shown. Review the transcription status.`
    }
    const processed = pageCount(plan.processedPages)
    if (processed !== null && detected !== null && processed <= detected) {
      const reportedRemaining = pageCount(plan.remainingPages)
      const remaining =
        plan.remainingPages === undefined
          ? detected - processed
          : reportedRemaining !== null &&
              reportedRemaining + processed === detected
            ? reportedRemaining
            : null
      return `${file.name}: ${processed} of ${detected} pages complete${remaining !== null ? `; ${remaining} remaining` : ''}. Transcription can continue.`
    }
    return `${file.name}: transcription can continue.`
  }
  if (detected !== null && detected > 0) {
    return `${file.name}: ${detected} ${detected === 1 ? 'page needs' : 'pages need'} review before transcription.`
  }
  return `${file.name}: review transcription before starting.`
}

/** OCR actions among loaded library sources; unloaded pages are not counted. */
const OcrAttentionSummary = () => {
  const files = useAppSelector(selectLibraryFiles)
  const [reviewId, setReviewId] = useState<number | null>(null)
  const actionable = useMemo(() => {
    const unique = new Map<number, MyFile>()
    for (const file of files) {
      if (
        file.status !== FileStatus.PROCESSING &&
        (file.ocr?.status === 'awaiting_approval' ||
          file.ocr?.status === 'partial')
      ) {
        if (!unique.has(file.id)) unique.set(file.id, file)
      }
    }
    return [...unique.values()]
  }, [files])
  useEffect(() => {
    if (reviewId !== null && !actionable.some((file) => file.id === reviewId)) {
      setReviewId(null)
    }
  }, [actionable, reviewId])
  const first = actionable[0]
  const reviewFile = actionable.find((file) => file.id === reviewId) ?? null

  if (!first && !reviewFile) return null

  return (
    <>
      {first && (
        <section
          aria-label='Scanned-page transcription'
          className='flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3'
        >
          <div className='flex min-w-0 items-start gap-3'>
            <ScanText
              aria-hidden='true'
              className='mt-0.5 h-4 w-4 shrink-0 text-amber-600'
            />
            <div className='min-w-0'>
              <p className='text-sm font-medium'>
                Scanned-page transcription needs attention
              </p>
              <p className='text-xs break-words text-muted-foreground'>
                {actionable.length === 1
                  ? describeSource(first)
                  : `${actionable.length} loaded sources have transcription actions waiting. Find others under Needs attention; clear any filters if needed.`}
              </p>
            </div>
          </div>
          <Button
            variant='outline'
            size='sm'
            aria-label={
              actionable.length > 1
                ? `Review first source: ${first.name}`
                : first.ocr?.status === 'partial' && !reportsNoRemaining(first)
                  ? `Continue transcription for ${first.name}`
                  : `Review transcription for ${first.name}`
            }
            onClick={() => setReviewId(first.id)}
          >
            {actionable.length > 1
              ? 'Review first source'
              : first.ocr?.status === 'partial' && !reportsNoRemaining(first)
                ? 'Continue transcription'
                : 'Review transcription'}
          </Button>
        </section>
      )}
      {reviewFile && (
        <OcrApprovalDialog
          file={reviewFile}
          onClose={() => setReviewId(null)}
        />
      )}
    </>
  )
}

export default OcrAttentionSummary
