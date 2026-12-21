import { renderToStaticMarkup } from 'react-dom/server'
import { Provider } from 'react-redux'
import { StaticRouter } from 'react-router-dom/server'
import { configureStore } from '@reduxjs/toolkit'
import { describe, expect, it, vi } from 'vitest'
import {
  getAllModels,
  getAvailableModels,
} from '@/redux/asyncThunks/conversation'
import conversation from '@/redux/conversationSlice'
import { EffortLevel, ModelTier, ReasoningLevel } from '@/utils/constants/model'
import Help from './index'

vi.mock('@/utils/draftStorage', () => ({
  loadDraftsFromLocalStorage: () => [],
}))
vi.mock('@/utils/requests', () => ({ baseRequest: vi.fn() }))

function setup() {
  const store = configureStore({ reducer: { conversation } })
  const render = () =>
    renderToStaticMarkup(
      <Provider store={store}>
        <StaticRouter location='/help'>
          <Help />
        </StaticRouter>
      </Provider>
    )
  return { dispatch: store.dispatch, render }
}

function checkLinks(html: string) {
  for (const path of [
    '/help/training',
    '/help/user-guide',
    '/access-help',
    '/docs/',
  ]) {
    expect(html).toContain(`href="${path}"`)
  }
}

describe('Help model directory', () => {
  it('keeps the guides available while the directory loads, fails and retries', () => {
    const { dispatch, render } = setup()
    dispatch(getAllModels.pending('directory'))
    dispatch(getAvailableModels.pending('wallet'))
    dispatch(
      getAvailableModels.fulfilled({ models: [], wallet: null }, 'wallet')
    )
    checkLinks(render())
    expect(render()).toContain('Loading models')
    dispatch(
      getAllModels.rejected(null, 'directory', undefined, 'internal diagnostic')
    )
    const failed = render()
    checkLinks(failed)
    expect(failed).toContain('Retry loading models')
    expect(failed).not.toContain('internal diagnostic')
    dispatch(getAllModels.pending('retry'))
    expect(render()).not.toContain('Retry loading models')
    dispatch(getAllModels.fulfilled([], 'retry'))
    expect(render()).toContain('No AI models available')
  })

  it('keeps the latest model list when a previous request finishes late', () => {
    const { dispatch, render } = setup()
    dispatch(getAllModels.pending('older'))
    dispatch(getAllModels.pending('latest'))
    dispatch(
      getAllModels.fulfilled(
        [
          {
            id: 1,
            name: 'Workshop model',
            provider: 'custom',
            description: null,
            tier: ModelTier.Flash,
            isActive: true,
            isReasoning: false,
            supportsTemperature: true,
            supportsEffort: false,
            supportsAdaptiveThinking: false,
            defaultEffort: EffortLevel.Low,
            maxEffort: EffortLevel.Low,
            defaultAdaptiveThinkingEnabled: false,
            reasoningLevel: ReasoningLevel.None,
            inputTokenRatePerMillion: 0,
            outputTokenRatePerMillion: 0,
          },
        ],
        'latest'
      )
    )
    dispatch(getAllModels.rejected(null, 'older'))
    const html = render()
    checkLinks(html)
    expect(html).toContain('Workshop model')
    expect(html).not.toContain('Retry loading models')
  })
})
