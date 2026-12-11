import { Link } from 'react-router-dom'
import { useAppSelector } from '@/redux/hooks'

/** The first-page API response does not include every file for large libraries. */
const IncompleteSourcesNotice = () => {
  const hasMore = useAppSelector((state) => state.files.filesHaveMorePages)
  if (!hasMore) return null
  return (
    <p
      role='status'
      className='rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-foreground'
    >
      Additional files in your account were not loaded. This view, search and
      sorting only use loaded sources.{' '}
      <Link
        to='/help'
        className='rounded-sm underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      >
        Help &amp; support
      </Link>{' '}
      or{' '}
      <a
        href='mailto:gt-ospo@gatech.edu'
        className='rounded-sm underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
      >
        email support
      </a>
    </p>
  )
}

export default IncompleteSourcesNotice
