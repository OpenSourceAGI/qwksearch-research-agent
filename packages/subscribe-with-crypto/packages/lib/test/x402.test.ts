import { describe, expect, it } from 'vitest'
import { BASE_NETWORK_ID, BASE_USDC_ADDRESS } from '../src/constants'
import {
  addressesEqual,
  assertBaseUsdcErc7710Option,
  buildX402PaymentPayload,
  decodeBase64Json,
  encodeBase64Json,
  encodePaymentSignatureHeader,
  getFacilitatorAddresses,
  parsePaymentRequiredHeader,
} from '../src/x402'
import type { X402PaymentOption } from '../src/types'

const validOption = (): X402PaymentOption => ({
  scheme: 'exact',
  network: BASE_NETWORK_ID,
  asset: BASE_USDC_ADDRESS,
  amount: '5000000',
  payTo: '0x1111111111111111111111111111111111111111',
  extra: {
    assetTransferMethod: 'erc7710',
    facilitatorAddresses: ['0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'],
  },
})

describe('x402 Base USDC challenge validation', () => {
  it('accepts a USDC-on-Base ERC-7710 option', () => {
    expect(assertBaseUsdcErc7710Option(validOption()).asset).toBe(BASE_USDC_ADDRESS)
  })

  it('rejects wrong network', () => {
    expect(() =>
      assertBaseUsdcErc7710Option({
        ...validOption(),
        network: 'eip155:84532',
      }),
    ).toThrow(/eip155:8453/)
  })

  it('rejects non-USDC asset', () => {
    expect(() =>
      assertBaseUsdcErc7710Option({
        ...validOption(),
        asset: '0x0000000000000000000000000000000000000001',
      }),
    ).toThrow(/Base USDC/)
  })

  it('rejects missing erc7710 transfer method', () => {
    expect(() =>
      assertBaseUsdcErc7710Option({
        ...validOption(),
        extra: { facilitators: ['0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'] },
      }),
    ).toThrow(/erc7710/)
  })

  it('rejects missing facilitators', () => {
    expect(() =>
      assertBaseUsdcErc7710Option({
        ...validOption(),
        extra: { assetTransferMethod: 'erc7710', facilitatorAddresses: [] },
      }),
    ).toThrow(/facilitator/)
  })

  it('reads facilitatorAddresses or facilitators', () => {
    expect(getFacilitatorAddresses(validOption())).toEqual([
      '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    ])
    expect(
      getFacilitatorAddresses({
        ...validOption(),
        extra: {
          assetTransferMethod: 'erc7710',
          facilitators: ['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'],
        },
      }),
    ).toEqual(['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'])
  })
})

describe('x402 encoding helpers', () => {
  it('round-trips JSON through base64', () => {
    const value = { hello: 'world', n: 42 }
    expect(decodeBase64Json(encodeBase64Json(value))).toEqual(value)
  })

  it('parses PAYMENT-REQUIRED and builds PAYMENT-SIGNATURE', () => {
    const required = { accepts: [validOption()], description: 'pro' }
    const header = encodeBase64Json(required)
    expect(parsePaymentRequiredHeader(header).accepts?.[0]?.asset).toBe(BASE_USDC_ADDRESS)

    const payload = buildX402PaymentPayload({
      accepted: validOption(),
      delegationManager: '0xdm',
      permissionContext: '0xctx',
      delegator: '0xuser',
    })
    expect(payload.x402Version).toBe(2)
    const sig = encodePaymentSignatureHeader(payload)
    expect(decodeBase64Json(sig)).toEqual(payload)
  })

  it('compares addresses case-insensitively', () => {
    expect(addressesEqual(BASE_USDC_ADDRESS, BASE_USDC_ADDRESS.toLowerCase())).toBe(true)
    expect(addressesEqual(BASE_USDC_ADDRESS, '0xdead')).toBe(false)
  })
})
