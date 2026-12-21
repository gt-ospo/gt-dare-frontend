import { renderToStaticMarkup } from 'react-dom/server'
import { Provider } from 'react-redux'
import { configureStore, type Middleware } from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import {
  createSocketMiddleware,
  socketConnect,
  socketRegenerate,
  socketSendMessage,
  socketStopGeneration,
  socketUnsubscribe,
  type SocketMessage,
} from '@/redux/middleware/socketMiddleware'
import socket, {
  SendRefusalCode,
  dismissSendWarning,
  socketDisconnected,
} from '@/redux/slices/socketSlice'
import { SenderType } from '@/utils/constants/conversation'
import ChatSendWarning from './ChatSendWarning'
import { rememberText, resolveDraft } from './chatDraft'

const io = vi.hoisted(() => vi.fn())
vi.mock('@/utils/authTokens', () => ({ socketAuth: vi.fn() }))
vi.mock('@/utils/socketWake', () => ({ reconnectOnWake: vi.fn() }))
vi.mock('socket.io-client', () => ({ io }))
vi.mock('@/utils/socketObservability', () => ({
  recordSocketLifecycle: vi.fn(),
}))

function setup() {
  const events: unknown[] = []
  const record: Middleware = () => (next) => (action) => {
    events.push(action)
    return next(action)
  }
  let receive!: (event: SocketMessage) => void
  const stopAck = vi.fn()
  const timeout = vi.fn(() => ({ emit: stopAck }))
  io.mockReturnValueOnce({
    timeout,
    connected: true,
    io: { on: vi.fn() },
    on: (name: string, callback: (event: SocketMessage) => void) => {
      if (name === 'message') receive = callback
    },
    emit: (
      _name: string,
      _data: unknown,
      ack: (reply: { success: boolean }) => void
    ) => {
      ack({ success: true })
    },
  })
  const store = configureStore({
    reducer: { socket },
    middleware: (defaults) =>
      defaults().concat(createSocketMiddleware(), record),
  })
  store.dispatch(socketConnect())
  store.dispatch({ type: 'websocket/connected' })
  const send = (message = 'Hi') =>
    store.dispatch(socketSendMessage('one', { message }))
  const reject = () =>
    receive({
      type: 'error',
      errorCode: 'validation_error',
      errorMessage: 'No API key found for provider PRIVATE_DETAIL.',
    })
  const render = (conversationId = 'one') =>
    renderToStaticMarkup(
      <Provider store={store}>
        <ChatSendWarning conversationId={conversationId} />
      </Provider>
    )
  return { store, receive, send, reject, render, events, timeout, stopAck }
}

describe('chat validation feedback', () => {
  it('shows a safe, scoped warning after a successful ack and a rejected first turn', () => {
    const { send, reject, render, events, store } = setup()
    send()
    expect(render()).toBe('')
    reject()
    reject()
    expect(render()).toContain('role="alert"')
    expect(render()).toContain('Try another model')
    expect(render()).not.toContain('PRIVATE_DETAIL')
    expect(JSON.stringify(events)).not.toContain('PRIVATE_DETAIL')
    expect(render('two')).toBe('')
    expect(store.getState().socket.sendRefusal).toBeNull()
    store.dispatch(dismissSendWarning())
    reject()
    expect(render()).toBe('')
  })

  it('clears the warning on retry and ignores errors after the user turn is saved', () => {
    const { send, reject, render, receive } = setup()
    send()
    reject()
    send()
    expect(render()).toBe('')
    receive({ type: 'message', senderType: SenderType.PLAYER, id: 1 })
    reject()
    expect(render()).toBe('')
  })

  it('does not attribute errors after leaving, regenerating or disconnecting to a prior send', () => {
    const { send, reject, render, store } = setup()
    for (const reset of [
      socketUnsubscribe('one'),
      socketRegenerate('one', '2', {}),
      socketDisconnected(),
    ]) {
      send()
      store.dispatch(reset)
      reject()
      expect(render()).toBe('')
    }
  })

  it('recovers only untouched plain text in the same chat without resending or saving it', () => {
    const { store, send, reject, events, receive } = setup()
    const composer = () => ({
      conversationId: 'one',
      input: '',
      plainText: true,
      send: store.getState().socket.chatSend,
    })
    const draft = rememberText(composer(), 'My original text')
    expect(rememberText({ ...composer(), plainText: false }, 'skip')).toBeNull()
    send('My original text')
    expect(resolveDraft(composer(), draft).input).toBe('')
    expect(rememberText(composer(), 'overlapping')).toBeNull()
    const edited = resolveDraft({ ...composer(), input: 'My edit' }, draft)
    expect(edited).toEqual({ draft: null, input: 'My edit' })
    reject()
    expect(resolveDraft(composer(), edited.draft).input).toBe('')
    expect(resolveDraft(composer(), draft).input).toBe('My original text')
    expect(
      resolveDraft({ ...composer(), conversationId: 'two' }, draft).draft
    ).toBeNull()
    expect(
      resolveDraft({ ...composer(), plainText: false }, draft).draft
    ).toBeNull()
    store.dispatch(dismissSendWarning())
    expect(resolveDraft(composer(), draft).input).toBe('My original text')
    expect(JSON.stringify(store.getState())).not.toContain('My original text')
    expect(
      events.filter(
        (event) =>
          typeof event === 'object' &&
          event &&
          'type' in event &&
          event.type === 'socket/sendMessage'
      )
    ).toHaveLength(1)
    send()
    receive({ type: 'message', senderType: SenderType.PLAYER, id: 1 })
    expect(resolveDraft(composer(), draft)).toEqual({ draft: null, input: '' })
  })

  it('keeps billing failures on the existing billing path', () => {
    const { send, receive, render, store } = setup()
    send()
    receive({
      type: 'error',
      errorCode: SendRefusalCode.SPEND_LIMIT_REACHED,
      errorMessage: 'Allowance used up',
    })
    expect(store.getState().socket.chatSend).toBeNull()
    expect(store.getState().socket.sendRefusal?.code).toBe(
      SendRefusalCode.SPEND_LIMIT_REACHED
    )
    expect(render()).toBe('')
  })
})

describe('stopping a running reply', () => {
  it.each([
    [null, { success: true }, null],
    [new Error('timeout'), undefined, /did not confirm/],
    [null, undefined, /did not confirm/],
    [null, { success: false }, /could not find a running reply/],
    [null, { success: true, error: 'internal diagnostic' }, /could not stop/],
  ] as const)(
    'targets the active message and reports the acknowledgement %#',
    async (error, response, expected) => {
      const { store, timeout, stopAck } = setup()
      const result = store.dispatch(socketStopGeneration('one', '17'))
      expect(timeout).toHaveBeenCalledWith(5000)
      expect(stopAck).toHaveBeenCalledWith(
        'stop_generation',
        { conversationId: 'one', messageId: '17' },
        expect.any(Function)
      )
      const acknowledge = stopAck.mock.calls[0][2]
      acknowledge(error, response)
      if (expected === null) {
        expect(await result).toBeNull()
      } else {
        expect(await result).toMatch(expected)
        expect(await result).not.toContain('internal diagnostic')
      }
    }
  )
})
