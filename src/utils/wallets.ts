import { UnifiedWallet, WalletStatusBalance } from '@/redux/types/billing'

/** User-owned LiteLLM keys run background jobs on the DARE default until a model is chosen. */
export const needsBackgroundModel = (wallet: UnifiedWallet): boolean =>
  wallet.type === 'LITELLM' &&
  wallet.source === 'USER' &&
  !wallet.backgroundModel

const walletBalanceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Show wallet balances in dollars and cents; usage details retain small charges. */
export const formatWalletBalance = (balance: string): string =>
  walletBalanceFormatter.format(Number(balance))

/** Two-decimal USD for spend; distinguish a positive amount below a cent. */
export const formatUsd = (amount: string): string => {
  const value = Number(amount)
  return value > 0 && value < 0.01 ? '<$0.01' : `$${value.toFixed(2)}`
}

/** Show a refill ceiling only when supplied by the backend. */
export const formatBalanceOfCeiling = (status: WalletStatusBalance): string => {
  const balance = formatWalletBalance(status.balance)
  const ceiling = status.ceiling
  if (
    typeof ceiling !== 'string' ||
    !/^\d+(?:\.\d+)?$/.test(ceiling) ||
    !Number.isFinite(Number(ceiling)) ||
    !Number.isFinite(Number(status.balance)) ||
    Number(status.balance) > Number(ceiling)
  ) return balance
  return `${balance} (refill limit ${formatWalletBalance(ceiling)})`
}

/** Four-decimal USD for per-reply costs and spend comparisons. */
export const formatUsdPrecise = (amount: string): string => {
  const value = Number(amount)
  return value > 0 && value < 0.0001 ? '<$0.0001' : `$${value.toFixed(4)}`
}

/** Form value for an optional API amount: "15.000000" → "15", null → "". */
export const toAmountInput = (amount: string | null): string =>
  amount === null ? '' : String(Number(amount))
