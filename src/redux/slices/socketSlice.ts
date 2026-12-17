/**
 * Socket State Slice
 *
 * Manages Socket.IO connection state.
 * Handles actions dispatched by socketMiddleware.
 */

import { createSlice, createAction } from '@reduxjs/toolkit'
import { SenderType } from '@/utils/constants/conversation'
import {
  CHAT_VALIDATION_ERROR,
  SOCKET_REGENERATE,
  SOCKET_SEND_MESSAGE,
  SOCKET_UNSUBSCRIBE,
  type socketSendMessage,
  type socketUnsubscribe,
} from '../middleware/socketMiddleware'
import type { Artifact, ArtifactType, ArtifactStatus } from '../types/artifact'

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

export interface SocketState {
  connected: boolean
  subscribedConversations: string[]
  error: string | null
  billingError: BillingError | null
  chatSend: {
    conversationId: string
    status: 'pending' | 'rejected' | 'dismissed'
  } | null
}

export enum BillingErrorCode {
  INSUFFICIENT_CREDITS = 'insufficient_credits',
  INSUFFICIENT_BALANCE = 'insufficient_balance',
  SPEND_LIMIT_REACHED = 'spend_limit_reached',
}

/** A chat send the backend refused for billing reasons. */
export interface BillingError {
  code: BillingErrorCode
  message: string
}

/** Wire shape of a chat `error` event (WebSocketResponseService.format_error). */
interface SocketErrorEvent {
  type: 'error'
  errorCode: string
  errorMessage?: string
}

const BILLING_ERROR_CODES = new Set<string>(Object.values(BillingErrorCode))

const isBillingErrorCode = (code: string): code is BillingErrorCode =>
  BILLING_ERROR_CODES.has(code)

export interface RawArtifact {
  id: number | string
  title?: string
  outline?: string
  content?: string
  artifactType?: ArtifactType
  status?: ArtifactStatus
  estimatedSections?: number
  currentSection?: number
  progress?: number
  wordCount?: number
  language?: string
  version?: number
  parentArtifactId?: number
  artifactGroupId?: number
  createdAt?: string
}

// ════════════════════════════════════════════════════════════════════════════
// ACTIONS (typed actions for middleware events)
// ════════════════════════════════════════════════════════════════════════════

export const socketConnected = createAction('websocket/connected')
export const socketDisconnected = createAction<{ reason?: string } | undefined>(
  'websocket/disconnected'
)
export const socketError = createAction<{ error: string }>('websocket/error')
export const socketSubscribed = createAction<{ conversationId: string }>(
  'socket/subscribed'
)
export const socketUnsubscribed = createAction<{ conversationId: string }>(
  'socket/unsubscribed'
)
export const socketSendError = createAction<{ error?: string }>(
  'socket/sendError'
)
export const socketSubscribeError = createAction<{ error?: string }>(
  'socket/subscribeError'
)

// ════════════════════════════════════════════════════════════════════════════
// INITIAL STATE
// ════════════════════════════════════════════════════════════════════════════

const initialState: SocketState = {
  connected: false,
  subscribedConversations: [],
  error: null,
  billingError: null,
  chatSend: null,
}

// ════════════════════════════════════════════════════════════════════════════
// SLICE
// ════════════════════════════════════════════════════════════════════════════

export const socketSlice = createSlice({
  name: 'socket',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null
    },
    dismissSendWarning: (state) => {
      if (state.chatSend?.status === 'rejected')
        state.chatSend.status = 'dismissed'
    },
    clearBillingError: (state) => {
      state.billingError = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(socketConnected, (state) => {
        state.connected = true
        state.error = null
      })
      .addCase(socketDisconnected, (state, action) => {
        state.connected = false
        state.chatSend = null
        if (action.payload?.reason) {
          state.error = `Disconnected: ${action.payload.reason}`
        }
      })
      .addCase(socketError, (state, action) => {
        state.error = action.payload.error
      })
      .addCase(socketSubscribed, (state, action) => {
        const { conversationId } = action.payload
        if (!state.subscribedConversations.includes(conversationId)) {
          state.subscribedConversations.push(conversationId)
        }
      })
      .addCase(socketUnsubscribed, (state, action) => {
        state.subscribedConversations = state.subscribedConversations.filter(
          (id) => id !== action.payload.conversationId
        )
      })
      .addCase(
        SOCKET_SEND_MESSAGE,
        (state, action: ReturnType<typeof socketSendMessage>) => {
          if (state.connected) {
            state.chatSend = {
              conversationId: action.payload.conversationId,
              status: 'pending',
            }
          }
        }
      )
      .addCase(
        SOCKET_UNSUBSCRIBE,
        (state, action: ReturnType<typeof socketUnsubscribe>) => {
          if (state.chatSend?.conversationId === action.payload.conversationId)
            state.chatSend = null
        }
      )
      .addCase(SOCKET_REGENERATE, (state) => {
        state.chatSend = null
      })
      .addCase(socketSendError, (state, action) => {
        state.chatSend = null
        state.error = action.payload.error || 'Failed to send message'
      })
      .addCase(socketSubscribeError, (state, action) => {
        state.error = action.payload.error || 'Failed to subscribe'
      })
      .addCase(
        'socket/message',
        (
          state,
          action: {
            type: 'socket/message'
            payload: { senderType: SenderType }
          }
        ) => {
          if (action.payload.senderType === SenderType.PLAYER)
            state.chatSend = null
        }
      )
      .addMatcher(
        (action): action is { type: string; payload: SocketErrorEvent } =>
          action.type === 'socket/error',
        (state, action) => {
          const { errorCode, errorMessage } = action.payload
          if (errorCode === CHAT_VALIDATION_ERROR) {
            if (state.chatSend?.status === 'pending')
              state.chatSend.status = 'rejected'
            return
          }
          state.chatSend = null
          if (
            isBillingErrorCode(errorCode) &&
            typeof errorMessage === 'string'
          ) {
            state.billingError = { code: errorCode, message: errorMessage }
          }
        }
      )
  },
})

export const { clearError, clearBillingError, dismissSendWarning } =
  socketSlice.actions
export default socketSlice.reducer

// ════════════════════════════════════════════════════════════════════════════
// HELPER: Map raw artifact to typed Artifact
// ════════════════════════════════════════════════════════════════════════════

export function mapRawArtifact(raw: RawArtifact): Artifact {
  return {
    id: Number(raw.id),
    title: raw.title ?? '',
    content: raw.content ?? '',
    artifactType: raw.artifactType ?? 'document',
    status: raw.status ?? 'completed',
    filename: '',
    contentType: '',
    version: raw.version ?? 1,
    parentArtifactId: raw.parentArtifactId,
    artifactGroupId: raw.artifactGroupId,
    createdAt: raw.createdAt,
  }
}
