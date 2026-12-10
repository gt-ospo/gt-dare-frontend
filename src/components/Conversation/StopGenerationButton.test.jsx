import { configureStore } from '@reduxjs/toolkit'
import { Provider } from 'react-redux'
import { act, create } from 'react-test-renderer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useSocket } from '@/hooks/useSocket'
import {
  createSocketMiddleware,
  socketConnect,
} from '@/redux/middleware/socketMiddleware'
import { toast } from '@/utils/toast'
import StopGenerationButton from './StopGenerationButton'

const transport = vi.hoisted(() => ({
  connected: true,
  on: vi.fn(),
  io: { on: vi.fn() },
  timeout: vi.fn(),
  emit: vi.fn(),
}))
vi.mock('socket.io-client', () => ({ io: () => transport }))
vi.mock('@/config/environment', () => ({
  config: { apiUrl: 'http://localhost', socketUrl: 'http://localhost' },
}))
vi.mock('@/utils/socketObservability', () => ({
  captureSocketFailure: vi.fn(),
  recordSocketLifecycle: vi.fn(),
}))
vi.mock('@/utils/toast', () => ({ toast: { error: vi.fn() } }))

function ComposerStop({ messageId }) {
  const { stopGeneration } = useSocket()
  return (
    <StopGenerationButton
      key={messageId}
      onStop={() => stopGeneration('test-chat', messageId)}
    />
  )
}

let renderer
let store

function show(id) {
  const tree = (
    <Provider store={store}>
      <ComposerStop messageId={id} />
    </Provider>
  )
  act(() => {
    if (renderer) renderer.update(tree)
    else renderer = create(tree)
  })
}

function button() {
  return renderer.root.findByType('button')
}
function click() {
  act(() => {
    void button().props.onClick()
  })
}
async function respond(error, result) {
  const [, , acknowledge] = transport.emit.mock.lastCall
  await act(async () => {
    acknowledge(error, result)
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', { setTimeout, clearTimeout })
  transport.timeout.mockReturnValue(transport)
  const initial = { socket: { connected: true, subscribedConversations: [] } }
  store = configureStore({
    reducer: (state = initial) => state,
    middleware: (defaults) => defaults().concat(createSocketMiddleware()),
  })
  store.dispatch(socketConnect('synthetic-fixture'))
  show('17')
})
afterEach(() => {
  act(() => renderer?.unmount())
  renderer = undefined
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('targets the active reply, waits for the acknowledgement and reenables retry if no final update arrives', async () => {
  click()
  expect(transport.timeout).toHaveBeenCalledWith(5000)
  expect(transport.emit).toHaveBeenCalledWith(
    'stop_generation',
    { conversationId: 'test-chat', messageId: '17' },
    expect.any(Function)
  )
  expect(button().props.disabled).toBe(true)
  expect(button().props['aria-label']).toBe('Stopping…')
  await respond(null, { success: true })
  expect(button().props['aria-label']).toBe('Stop requested')
  act(() => vi.advanceTimersByTime(5000))
  expect(button().props.disabled).toBe(false)
  expect(toast.error).not.toHaveBeenCalled()
})

it.each([
  [new Error('timeout'), undefined, /did not confirm/],
  [null, undefined, /did not confirm/],
  [null, { error: 'private diagnostic' }, /could not stop/],
  [null, { success: true, error: 'inconsistent reply' }, /could not stop/],
  [null, { success: false }, /could not find a running reply/],
])(
  'allows retry after an unsuccessful acknowledgement',
  async (error, reply, message) => {
    click()
    await respond(error, reply)
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(message))
    expect(button().props.disabled).toBe(false)
  }
)

it('does not send a stop when offline and gives retry feedback', async () => {
  transport.connected = false
  try {
    await act(async () => {
      await button().props.onClick()
    })
    expect(transport.emit).not.toHaveBeenCalled()
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/reconnecting/)
    )
    expect(button().props.disabled).toBe(false)
  } finally {
    transport.connected = true
  }
})

it('ignores a late failure from the previous reply', async () => {
  click()
  show('18')
  expect(button().props.disabled).toBe(false)
  await respond(null, { error: 'stale' })
  expect(toast.error).not.toHaveBeenCalled()
  expect(button().props['aria-label']).toBe('Stop generating')
})
