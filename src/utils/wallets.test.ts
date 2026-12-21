import { describe, expect, it } from 'vitest'
import {
  formatBalanceOfCeiling,
  formatUsd,
  formatUsdPrecise,
  formatWalletBalance,
} from './wallets'

describe('wallet balances and charges', () => {
  it('keeps cents in the wallet while showing small nonzero usage', () => {
    expect(formatWalletBalance('5.000000')).toBe('$5.00')
    expect(formatUsd('0.000012')).toBe('<$0.01')
    expect(formatUsdPrecise('0.000012')).toBe('<$0.0001')
    expect(formatUsdPrecise('0')).toBe('$0.0000')
  })
  it('only labels an applicable refill ceiling', () => {
    const balance = {
      kind: 'BALANCE',
      balance: '4.250000',
      lastRefillAt: null,
    } as const
    expect(formatBalanceOfCeiling(balance)).toBe('$4.25')
    expect(formatBalanceOfCeiling({ ...balance, ceiling: '5' })).toBe(
      '$4.25 (refill limit $5.00)'
    )
    expect(formatBalanceOfCeiling({ ...balance, ceiling: '4' })).toBe('$4.25')
  })
})
