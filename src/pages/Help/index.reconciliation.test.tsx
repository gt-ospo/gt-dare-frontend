import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'

const state = vi.hoisted(() => ({ conversation: { allModels: [] as unknown[], loading: false, error: '' } }))
vi.mock('react-redux', () => ({ useDispatch: () => vi.fn(), useSelector: (f: (s: typeof state) => unknown) => f(state) }))
vi.mock('@/redux/asyncThunks/conversation', () => ({ getAvailableModels: () => ({type: 'synthetic/models'}), getAllModels: () => ({type: 'synthetic/all-models'}) }))
import Help from './index'

const render = () => renderToStaticMarkup(<StaticRouter><Help /></StaticRouter>)
beforeEach(() => { state.conversation = { allModels: [], loading: false, error: '' } })

describe('Help when model information is unavailable', () => {
  it('keeps training and manual links available while models load', () => {
    state.conversation.loading = true
    const html = render()
    expect(html).toContain('href="/help/training"')
    expect(html).toContain('href="/help/user-guide"')
    expect(html).toContain('Loading models...')
  })
  it('keeps account help available when models fail to load', () => {
    state.conversation.error = 'Synthetic failure'
    const html = render()
    expect(html).toContain('href="/access-help"')
    expect(html).toContain('Synthetic failure')
  })
})
