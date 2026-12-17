import { describe, expect, it } from 'vitest'
import {
  BASE_NETWORK_ID,
  BASE_USDC,
  BASE_USDC_ADDRESS,
  DEFAULT_SUBSCRIPTION_AMOUNT_ATOMIC,
  DEFAULT_SUBSCRIPTION_PRICE_USD,
  METAMASK_X402_FACILITATOR_URL,
} from '../src/constants'
import { formatUsdc, parseUsdc } from '../src/wallet'

describe('BASE_USDC (Base mainnet)', () => {
  it('pins Circle USDC on eip155:8453', () => {
    expect(BASE_NETWORK_ID).toBe('eip155:8453')
    expect(BASE_USDC.network).toBe('eip155:8453')
    expect(BASE_USDC.chainId).toBe(8453)
    expect(BASE_USDC.address).toBe('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')
    expect(BASE_USDC_ADDRESS).toBe(BASE_USDC.address)
    expect(BASE_USDC.symbol).toBe('USDC')
    expect(BASE_USDC.decimals).toBe(6)
  })

  it('defaults subscription price to $5.00 / 5e6 atomic units', () => {
    expect(DEFAULT_SUBSCRIPTION_PRICE_USD).toBe('$5.00')
    expect(DEFAULT_SUBSCRIPTION_AMOUNT_ATOMIC).toBe(5_000_000n)
  })

  it('points at the MetaMask Base mainnet facilitator', () => {
    expect(METAMASK_X402_FACILITATOR_URL).toContain('base-mainnet')
    expect(METAMASK_X402_FACILITATOR_URL).toContain('/x402')
  })
})

describe('USDC amount helpers', () => {
  it('parses and formats 6-decimal USDC', () => {
    expect(parseUsdc('5.00')).toBe(5_000_000n)
    expect(parseUsdc('0.01')).toBe(10_000n)
    expect(formatUsdc(5_000_000n)).toBe('5.00')
    expect(formatUsdc(10_000)).toBe('0.01')
  })
})
