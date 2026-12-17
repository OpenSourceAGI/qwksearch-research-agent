/**
 * Canonical USDC-on-Base (eip155:8453) payment config for x402 + ERC-7710.
 * Seller middleware and buyer grant/pay flows must use these values — not
 * Sepolia, FakeUSDT, or another chain/token.
 */

/** CAIP-2 network id for Base mainnet (MetaMask x402 facilitator table). */
export const BASE_NETWORK_ID = 'eip155:8453' as const

/** Official Circle USDC on Base mainnet. */
export const BASE_USDC_ADDRESS =
  '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' as `0x${string}`

export const BASE_USDC = {
  address: BASE_USDC_ADDRESS,
  symbol: 'USDC',
  name: 'USD Coin',
  decimals: 6,
  network: BASE_NETWORK_ID,
  chainId: 8453,
} as const

/** MetaMask facilitator that settles ERC-7710 payments on Base mainnet. */
export const METAMASK_X402_FACILITATOR_URL =
  'https://tx-sentinel-base-mainnet.dev-api.cx.metamask.io/platform/v2/x402' as const

/** Default subscription price advertised to x402 (`$` → USDC via ExactEvm). */
export const DEFAULT_SUBSCRIPTION_PRICE_USD = '$5.00' as const

/** Default plan amount in USDC atomic units (6 decimals). */
export const DEFAULT_SUBSCRIPTION_AMOUNT_ATOMIC = 5_000_000n

/** Monthly period for ERC-7715 `erc20-token-periodic` grants (seconds). */
export const SUBSCRIPTION_PERIOD_SECONDS = 60 * 60 * 24 * 30
