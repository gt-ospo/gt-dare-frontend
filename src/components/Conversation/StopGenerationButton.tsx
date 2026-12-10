import { useEffect, useRef, useState } from 'react'
import { Loader2, Square } from 'lucide-react'
import type { StopFailure } from '@/redux/middleware/socketMiddleware'
import { toast } from '@/utils/toast'

interface StopGenerationButtonProps {
  onStop?: () => Promise<StopFailure>
}

export default function StopGenerationButton({
  onStop,
}: StopGenerationButtonProps) {
  const mounted = useRef(false)
  const [state, setState] = useState<'idle' | 'pending' | 'accepted'>('idle')

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (state !== 'accepted') return
    // The final message normally removes this button. Allow retry if that
    // update never arrives after the server acknowledged cancellation.
    const timeout = window.setTimeout(() => setState('idle'), 5000)
    return () => window.clearTimeout(timeout)
  }, [state])

  const stop = async () => {
    if (state !== 'idle' || !onStop) return
    setState('pending')
    const failure = await onStop().catch(
      () => 'The stop request failed. Please try again.'
    )
    if (!mounted.current) return
    if (failure) {
      toast.error(failure)
      setState('idle')
      return
    }
    setState('accepted')
  }
  const label =
    state === 'pending'
      ? 'Stopping…'
      : state === 'accepted'
        ? 'Stop requested'
        : 'Stop generating'

  return (
    <button
      type='button'
      disabled={!onStop || state !== 'idle'}
      className='flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-secondary text-secondary-foreground transition-colors hover:bg-secondary/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-default disabled:opacity-70'
      onClick={stop}
      aria-label={label}
      title={label}
    >
      {state === 'idle' ? (
        <Square className='h-3 w-3 fill-current' />
      ) : (
        <Loader2 className='h-3.5 w-3.5 animate-spin motion-reduce:animate-none' />
      )}
    </button>
  )
}
