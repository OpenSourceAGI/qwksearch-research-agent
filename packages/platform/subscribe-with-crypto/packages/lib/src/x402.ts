import { BASE_NETWORK_ID, BASE_USDC_ADDRESS } from './constants'
import type { X402PaymentOption, X402PaymentPayload, X402PaymentRequired } from './types'

/** Browser- and Node-safe JSON → base64 (UTF-8). */
export const encodeBase64Json = (value: unknown): string => {
  const json = JSON.stringify(value)
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(json, 'utf8').toString('base64')
  }
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** Browser- and Node-safe base64 → JSON. */
export const decodeBase64Json = <T = unknown>(encoded: string): T => {
  let json: string
  if (typeof Buffer !== 'undefined') {
    json = Buffer.from(encoded, 'base64').toString('utf8')
  } else {
    const binary = atob(encoded)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    json = new TextDecoder().decode(bytes)
  }
  return JSON.parse(json) as T
}

export const parsePaymentRequiredHeader = (header: string): X402PaymentRequired =>
  decodeBase64Json<X402PaymentRequired>(header)

export const addressesEqual = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase()

/**
 * Ensures the 402 challenge is USDC on Base via ERC-7710 — rejects wrong
 * chain, token, or transfer method so the buyer never redelegates for a
 * mismatched asset.
 */
export const assertBaseUsdcErc7710Option = (
  accepted: X402PaymentOption | undefined,
): X402PaymentOption => {
  if (!accepted) throw new Error('No accepted payment terms in challenge')

  if (accepted.scheme && accepted.scheme !== 'exact') {
    throw new Error(`Unsupported payment scheme: ${accepted.scheme}`)
  }

  if (accepted.network && accepted.network !== BASE_NETWORK_ID) {
    throw new Error(
      `Expected network ${BASE_NETWORK_ID} (Base USDC), got ${accepted.network}`,
    )
  }

  if (!accepted.asset) {
    throw new Error('Payment challenge missing asset address')
  }

  if (!addressesEqual(accepted.asset, BASE_USDC_ADDRESS)) {
    throw new Error(
      `Expected Base USDC (${BASE_USDC_ADDRESS}), got ${accepted.asset}`,
    )
  }

  if (accepted.extra?.assetTransferMethod !== 'erc7710') {
    throw new Error('Server requires erc7710 asset transfer method')
  }

  if (!getFacilitatorAddresses(accepted).length) {
    throw new Error('No facilitator addresses in challenge')
  }

  return accepted
}

/** MetaMask publishes `facilitatorAddresses`; some docs use `facilitators`. */
export const getFacilitatorAddresses = (accepted: X402PaymentOption): string[] => {
  const fromMm = accepted.extra?.facilitatorAddresses
  if (fromMm?.length) return fromMm
  return accepted.extra?.facilitators ?? []
}

export const buildX402PaymentPayload = (params: {
  accepted: X402PaymentOption
  delegationManager: string
  permissionContext: string
  delegator: string
  x402Version?: number
}): X402PaymentPayload => ({
  x402Version: params.x402Version ?? 2,
  accepted: params.accepted,
  payload: {
    delegationManager: params.delegationManager,
    permissionContext: params.permissionContext,
    delegator: params.delegator,
  },
})

export const encodePaymentSignatureHeader = (payload: X402PaymentPayload): string =>
  encodeBase64Json(payload)
