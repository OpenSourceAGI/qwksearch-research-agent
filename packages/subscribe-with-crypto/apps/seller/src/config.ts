import { HTTPFacilitatorClient } from '@x402/core/server'
import {
  BASE_NETWORK_ID,
  BASE_USDC,
  DEFAULT_SUBSCRIPTION_AMOUNT_ATOMIC,
  DEFAULT_SUBSCRIPTION_PRICE_USD,
  METAMASK_X402_FACILITATOR_URL,
} from '../../../packages/lib/src/constants'

export const PORT = Number(process.env.PORT ?? 4402)

/** CAIP-2 Base mainnet — must stay eip155:8453 for USDC x402. */
export const NETWORK_ID = BASE_NETWORK_ID

export const TREASURY_ADDRESS = (process.env.TREASURY_ADDRESS ??
  '0x0000000000000000000000000000000000000000') as `0x${string}`

/** Human price string for x402 ExactEvm (`$5.00` → 5 USDC on Base). */
export const SUBSCRIPTION_PRICE =
  process.env.SUBSCRIPTION_PRICE ?? DEFAULT_SUBSCRIPTION_PRICE_USD

export const SUBSCRIPTION_AMOUNT_ATOMIC = Number(
  process.env.SUBSCRIPTION_AMOUNT_ATOMIC ?? DEFAULT_SUBSCRIPTION_AMOUNT_ATOMIC.toString(),
)

export const USDC = BASE_USDC

export const facilitatorClient = new HTTPFacilitatorClient({
  url: process.env.X402_FACILITATOR_URL ?? METAMASK_X402_FACILITATOR_URL,
})
