import type { SocketState } from '@/redux/slices/socketSlice'

interface TextDraft {
  conversationId: string
  text: string
}

interface Composer {
  conversationId?: string
  input: string
  plainText: boolean
  send: SocketState['chatSend']
}

// A validation packet has no request ID. Overlapping sends are ambiguous.
export function rememberText(
  composer: Composer,
  text: string
): TextDraft | null {
  const { conversationId, plainText, send } = composer
  if (!conversationId || !plainText || send?.status === 'pending') return null
  return { conversationId, text }
}

export function resolveDraft(composer: Composer, draft: TextDraft | null) {
  const { conversationId, input, plainText, send } = composer
  if (
    !draft ||
    !send ||
    !plainText ||
    input !== '' ||
    conversationId !== draft.conversationId ||
    send.conversationId !== conversationId
  ) {
    return { draft: null, input }
  }
  return { draft, input: send.status === 'pending' ? input : draft.text }
}
