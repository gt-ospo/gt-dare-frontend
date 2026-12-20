import { expect, it } from 'vitest'
import type { Message } from '@/redux/types/conversation'
import { SenderType } from '@/utils/constants/conversation'
import { estimatedUsageFields, tokenTotals } from './usageDetails'

const stopped: Message = {
  id: '1',
  message: 'Generation stopped.',
  senderType: SenderType.AI_ASSISTANT,
  senderName: 'Assistant',
  createdAt: '2026-12-01',
  inputTokens: 28,
  outputTokens: 10,
  cost: '0.012',
  usageDetails: [
    { round: 1, inputTokens: 21, outputTokens: 9 },
    {
      round: 2,
      inputTokens: 7,
      outputTokens: 4,
      estimated: true,
      estimatedFields: ['output_tokens'],
    },
  ],
}

it('keeps a stopped round visible without adding its local estimate to reported usage', () => {
  expect([...estimatedUsageFields(stopped)]).toEqual(['outputTokens'])
  expect(tokenTotals(stopped)).toEqual({
    uncached: 28,
    cacheRead: 0,
    cacheWrite: 0,
    output: 10,
    cost: 0.012,
  })
})

it('uses zero billing totals for an estimate without any reported usage', () => {
  const estimate: Message = {
    ...stopped,
    inputTokens: 0,
    outputTokens: 0,
    cost: null,
    usageDetails: [
      {
        round: 1,
        inputTokens: 17,
        outputTokens: 8,
        estimated: true,
        estimatedFields: ['input_tokens', 'outputTokens'],
      },
    ],
  }
  expect([...estimatedUsageFields(estimate)]).toEqual([
    'inputTokens',
    'outputTokens',
  ])
  expect(tokenTotals(estimate)).toEqual({
    uncached: 0,
    cacheRead: 0,
    cacheWrite: 0,
    output: 0,
    cost: 0,
  })
})
