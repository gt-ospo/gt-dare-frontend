import { FileStatus } from '@/utils/constants/file'
import { SortDirectionEnum } from '@/utils/constants/sort'
import { sortFiles } from '@/utils/sortUtils'
import { MyFile } from '@/redux/types/files'
import { Tag } from '@/redux/types/tags'

export const SORT_COLUMNS = [
  'File Name',
  'File Type',
  'Size',
  'Date Created',
  'Tags',
  'Status',
] as const
export type SourceSortColumn = (typeof SORT_COLUMNS)[number]
export type SourceSort = {
  column: SourceSortColumn
  direction: SortDirectionEnum
}
export const DEFAULT_SOURCE_SORT: SourceSort = {
  column: 'Date Created',
  direction: SortDirectionEnum.DESC,
}
export const parseSourceSort = (value: unknown): SourceSort => {
  if (!value || typeof value !== 'object') return DEFAULT_SOURCE_SORT
  const candidate = value as { column?: unknown; direction?: unknown }
  return SORT_COLUMNS.some((column) => column === candidate.column) &&
    (candidate.direction === SortDirectionEnum.ASC ||
      candidate.direction === SortDirectionEnum.DESC)
    ? {
        column: candidate.column as SourceSortColumn,
        direction: candidate.direction,
      }
    : DEFAULT_SOURCE_SORT
}
const statusName = (file: MyFile) => {
  switch (file.status) {
    case FileStatus.PROCESSING:
      return 'processing'
    case FileStatus.PROCESSED:
      return 'processed'
    case FileStatus.FAILED:
      return 'failed'
    case FileStatus.NEEDS_OCR:
      return 'needs ocr'
    default:
      return ''
  }
}
export const sortSourceFiles = (
  files: MyFile[],
  sort: SourceSort,
  tags: Tag[]
): MyFile[] => {
  if (sort.column !== 'Status')
    return sortFiles(files, sort.column, sort.direction, tags)
  const direction = sort.direction === SortDirectionEnum.ASC ? 1 : -1
  return [...files].sort(
    (a, b) => statusName(a).localeCompare(statusName(b)) * direction
  )
}
