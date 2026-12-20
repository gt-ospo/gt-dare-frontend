import {
  EllipsisVerticalIcon,
  Eye,
  FolderMinus,
  Hash,
  RefreshCw,
  ScanText,
  Share2,
  Tag as TagIcon,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Tooltip,
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import TagsDisplay from '@/components/FileManager/TagsDisplay'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { useAppSelector } from '@/redux/hooks'
import { ContentMatch, MyFile, MyFolder } from '@/redux/types/files'
import { Tag } from '@/redux/types/tags'
import { DOCUMENT_PARSER_LABELS, FileStatus } from '@/utils/constants/file'
import { getFileIcon } from '@/utils/constants/files'
import { formatRelativeDate } from '@/utils/dateUtils'
import { formatFileSize } from '@/utils/files'
import { cn } from '@/lib/utils'
import { isSpreadsheetFile } from '@/utils/spreadsheet/protocol'
import MatchSnippet from './MatchSnippet'
import SourceStatusBadge from './SourceStatusBadge'

export type SourceRowAction =
  | 'view'
  | 'tag'
  | 'share'
  | 'reprocess'
  | 'reviewOcr'
  | 'tokens'
  | 'removeFromFolder'
  | 'delete'

interface SourceRowProps {
  file: MyFile
  folders: MyFolder[]
  match?: ContentMatch
  allTags: Tag[]
  selected: boolean
  canShare: boolean
  canRemoveFromFolder: boolean
  onSelectedChange: (fileId: number, selected: boolean) => void
  onAction: (action: SourceRowAction, file: MyFile) => void
  onRemoveTag: (file: MyFile, tagId: number) => void
}

const SourceRow = ({
  file,
  folders,
  match,
  allTags,
  selected,
  canShare,
  canRemoveFromFolder,
  onSelectedChange,
  onAction,
  onRemoveTag,
}: SourceRowProps) => {
  const searchQuery = useAppSelector((state) => state.files.searchQuery.trim())
  const name = file.name || 'Unnamed'
  const enableOcr = useFeatureFlag('enableOcr', true)
  const ocrActionable =
    enableOcr &&
    (file.ocr?.status === 'awaiting_approval' || file.ocr?.status === 'partial')

  return (
    <li
      className={cn(
        'flex flex-col gap-1 px-3 py-2.5 transition-colors hover:bg-accent/50',
        selected && 'bg-primary/5'
      )}
    >
      <div className='flex items-center gap-3'>
        <Checkbox
          aria-label={`Select ${name}`}
          checked={selected}
          onCheckedChange={(checked) =>
            onSelectedChange(file.id, checked === true)
          }
        />
        <button
          type='button'
          className='flex min-w-0 shrink items-center gap-2.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
          onClick={() => onAction('view', file)}
        >
          <span className='shrink-0'>{getFileIcon(file.fileType)}</span>
          <span className='truncate text-sm font-medium' title={name}>
            {name}
          </span>
        </button>
        <div className='flex min-w-0 flex-1 flex-wrap items-center gap-1.5 [&>*]:max-w-full [&>*]:break-words'>
          {folders.map((folder) => (
            <Badge key={folder.id} variant='outline' className='font-normal'>
              <span className='min-w-0 [overflow-wrap:anywhere]'>
                {folder.name}
              </span>
            </Badge>
          ))}
          <TagsDisplay
            tags={file.tags}
            allTags={allTags}
            fileId={file.id}
            maxVisible={2}
            wrapLongTags
            onRemove={(tagId) => onRemoveTag(file, tagId)}
          />
          {isSpreadsheetFile(name) && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant='outline' className='cursor-help font-normal'>
                    Table
                  </Badge>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent className='max-w-xs'>
                    Search finds this table by a summary of its columns, not row
                    by row. For exact answers, attach it with Code sandbox on.
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            </TooltipProvider>
          )}
          {!file.spinIndexUnavailable && <SourceStatusBadge file={file} />}
        </div>
        <span className='ml-auto hidden shrink-0 text-xs whitespace-nowrap text-muted-foreground sm:block'>
          {formatFileSize(file.size)} · {formatRelativeDate(file.createdAt)}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Actions for ${name}`}
            className='shrink-0 rounded-md p-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
          >
            <EllipsisVerticalIcon className='h-4 w-4 text-muted-foreground' />
          </DropdownMenuTrigger>
          <DropdownMenuContent align='end'>
            {ocrActionable && (
              <DropdownMenuItem onClick={() => onAction('reviewOcr', file)}>
                <ScanText className='mr-2 h-4 w-4' />
                {file.ocr?.status === 'partial'
                  ? 'Continue transcription'
                  : 'Review transcription'}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => onAction('view', file)}>
              <Eye className='mr-2 h-4 w-4' />
              View
            </DropdownMenuItem>
            {!file.isMedia && (
              <DropdownMenuItem onClick={() => onAction('tokens', file)}>
                <Hash className='mr-2 h-4 w-4' />
                Tokens
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => onAction('tag', file)}>
              <TagIcon className='mr-2 h-4 w-4' />
              {file.tags.length === 0 ? 'Add tags' : 'Edit tags'}
            </DropdownMenuItem>
            {canShare && (
              <DropdownMenuItem onClick={() => onAction('share', file)}>
                <Share2 className='mr-2 h-4 w-4' />
                Share
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={file.status === FileStatus.PROCESSING || file.isMedia}
              onClick={() => onAction('reprocess', file)}
            >
              <RefreshCw className='mr-2 h-4 w-4' />
              {file.status === FileStatus.STORED
                ? 'Index for search'
                : 'Reprocess document'}
            </DropdownMenuItem>
            {canRemoveFromFolder && (
              <DropdownMenuItem
                onClick={() => onAction('removeFromFolder', file)}
              >
                <FolderMinus className='mr-2 h-4 w-4' />
                Remove from folder
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className='text-destructive focus:text-destructive'
              onClick={() => onAction('delete', file)}
            >
              <Trash2 className='mr-2 h-4 w-4' />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {((!file.isMedia && file.parserName) ||
        (canShare && (file.isSharedPublicly || file.isSharedByMe)) ||
        file.isSharedByMe) && (
        <div className='ml-9 flex min-w-0 flex-wrap items-center gap-1.5 [&>*]:max-w-full [&>*]:break-words'>
          {!file.isMedia && file.parserName && (
            <Badge
              variant='outline'
              className='font-normal text-muted-foreground'
              title='Parser used for the current document content'
            >
              {DOCUMENT_PARSER_LABELS[file.parserName] ?? file.parserName}
            </Badge>
          )}
          {canShare && file.isSharedPublicly && (
            <Badge variant='outline' className='font-normal'>
              Shared with everyone
            </Badge>
          )}
          {canShare && file.isSharedByMe && !file.isSharedPublicly && (
            <Badge variant='outline' className='font-normal'>
              Shared with specific users
            </Badge>
          )}
          {file.isSharedByMe && (
            <Badge variant='outline' className='font-normal'>
              Shared by you
            </Badge>
          )}
        </div>
      )}
      {file.spinIndexUnavailable && (
        <div className='ml-9 flex min-w-0 flex-wrap gap-1.5'>
          <SourceStatusBadge file={file} />
        </div>
      )}
      {match && <MatchSnippet match={match} query={searchQuery} />}
    </li>
  )
}

export default SourceRow
