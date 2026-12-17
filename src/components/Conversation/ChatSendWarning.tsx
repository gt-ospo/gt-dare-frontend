import { X } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '@/redux/hooks'
import { dismissSendWarning } from '@/redux/slices/socketSlice'

interface ChatSendWarningProps {
  conversationId: string
}

export default function ChatSendWarning({
  conversationId,
}: ChatSendWarningProps) {
  const dispatch = useAppDispatch()
  const send = useAppSelector((state) => state.socket.chatSend)
  if (send?.status !== 'rejected' || send.conversationId !== conversationId)
    return null

  return (
    <div
      role='alert'
      className='mx-4 mt-2 flex items-center gap-2 rounded-lg border border-destructive/50 bg-background px-3 py-2 text-sm text-foreground'
    >
      <span className='flex-1'>
        We couldn&apos;t send your message. Try another model and send it again.
        If this keeps happening, contact your administrator.
      </span>
      <button
        type='button'
        className='rounded p-1 hover:bg-accent'
        onClick={() => dispatch(dismissSendWarning())}
        aria-label='Dismiss send warning'
      >
        <X className='h-4 w-4' aria-hidden />
      </button>
    </div>
  )
}
