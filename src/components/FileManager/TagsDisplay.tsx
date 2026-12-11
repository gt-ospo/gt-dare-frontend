import React from 'react'
import { X } from 'lucide-react'
import { Badge, badgeVariants } from '../ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { getTagColor } from '@/utils/files'
import { cn } from '@/lib/utils'

interface Tag {
  id: number
  label: string
}

interface TagsDisplayProps {
  tags: number[]
  allTags: Tag[]
  fileId: number
  maxVisible?: number
  wrapLongTags?: boolean
  /** Shows an × on each tag that takes it off the file. */
  onRemove?: (tagId: number) => void
}

const TagChip = ({
  tag,
  onRemove,
  wrapLongTags,
}: {
  tag: Tag
  wrapLongTags?: boolean
  onRemove?: (tagId: number) => void
}) => (
  <Badge
    variant={getTagColor(tag.label)}
    selected={true}
    className={cn(
      'group/tag gap-0.5 text-xs',
      wrapLongTags && 'max-w-full min-w-0 whitespace-normal'
    )}
  >
    {wrapLongTags ? (
      <span className='min-w-0 [overflow-wrap:anywhere]'>{tag.label}</span>
    ) : (
      tag.label
    )}
    {onRemove && (
      <button
        type='button'
        aria-label={`Remove tag ${tag.label}`}
        onClick={(event) => {
          event.stopPropagation()
          onRemove(tag.id)
        }}
        className='pointer-events-none -mr-1 ml-0.5 inline-flex shrink-0 items-center justify-center rounded-full p-0.5 opacity-0 group-hover/tag:pointer-events-auto group-hover/tag:opacity-100 hover:bg-black/10 focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:hover:bg-white/20 [@media(any-pointer:coarse)]:pointer-events-auto [@media(any-pointer:coarse)]:min-h-6 [@media(any-pointer:coarse)]:min-w-6 [@media(any-pointer:coarse)]:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:min-h-6 [@media(hover:none)]:min-w-6 [@media(hover:none)]:opacity-100'
      >
        <X className='h-2.5 w-2.5' />
      </button>
    )}
  </Badge>
)

const TagsDisplay: React.FC<TagsDisplayProps> = ({
  tags,
  allTags,
  fileId,
  maxVisible = 2,
  onRemove,
  wrapLongTags = false,
}) => {
  if (!Array.isArray(tags) || tags.length === 0) {
    return null
  }

  const tagObjects = tags
    .map((tagId) => allTags.find((t) => t.id === tagId))
    .filter((tag): tag is Tag => tag !== undefined)

  if (tagObjects.length === 0) {
    return null
  }

  const visibleTags = tagObjects.slice(0, maxVisible)
  const remainingTags = tagObjects.slice(maxVisible)

  return (
    <div className='flex max-w-[180px] flex-wrap items-center gap-1'>
      {visibleTags.map((tag) => (
        <TagChip
          key={`${fileId}-${tag.id}`}
          tag={tag}
          onRemove={onRemove}
          wrapLongTags={wrapLongTags}
        />
      ))}

      {remainingTags.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type='button'
              aria-label={`Show ${remainingTags.length} more ${remainingTags.length === 1 ? 'tag' : 'tags'}`}
              className={cn(
                badgeVariants({ variant: 'gray' }),
                'cursor-pointer text-xs hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [@media(any-pointer:coarse)]:min-h-6 [@media(any-pointer:coarse)]:min-w-6 [@media(hover:none)]:min-h-6 [@media(hover:none)]:min-w-6'
              )}
            >
              +{remainingTags.length} more
            </button>
          </PopoverTrigger>
          <PopoverContent className='w-auto p-2' align='start'>
            <div className='flex flex-wrap gap-1'>
              {remainingTags.map((tag) => (
                <TagChip
                  key={`${fileId}-remaining-${tag.id}`}
                  tag={tag}
                  onRemove={onRemove}
                  wrapLongTags={wrapLongTags}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}

export default TagsDisplay
