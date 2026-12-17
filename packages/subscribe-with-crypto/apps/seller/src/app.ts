import express from 'express'
import cors from 'cors'
import { paymentMiddleware, x402ResourceServer } from '@x402/express'
import { x402ExactEvmErc7710ServerScheme } from '@metamask/x402'
import {
  NETWORK_ID,
  PORT,
  SUBSCRIPTION_AMOUNT_ATOMIC,
  SUBSCRIPTION_PRICE,
  TREASURY_ADDRESS,
  USDC,
  facilitatorClient,
} from './config'

const app = express()

const resourceServer = new x402ResourceServer(facilitatorClient).register(
  NETWORK_ID,
  new x402ExactEvmErc7710ServerScheme(),
)

app.use(cors({ exposedHeaders: ['PAYMENT-REQUIRED', 'PAYMENT-RESPONSE'] }))
app.use(express.json())

// ── x402 payment middleware (USDC on Base via ERC-7710) ───────────────────────
// `price: '$…'` is resolved by ExactEvm to Base USDC on NETWORK_ID (eip155:8453).
// `assetTransferMethod: 'erc7710'` makes @metamask/x402 publish facilitator
// addresses for MetaMask delegation settlement.
app.use(
  paymentMiddleware(
    {
      'GET /api/pro': {
        accepts: [
          {
            scheme: 'exact',
            price: SUBSCRIPTION_PRICE,
            network: NETWORK_ID,
            payTo: TREASURY_ADDRESS,
            extra: { assetTransferMethod: 'erc7710' },
          },
        ],
        description: `Monthly ${USDC.symbol} subscription on Base (${NETWORK_ID})`,
        mimeType: 'application/json',
      },
    },
    resourceServer,
  ),
)

// ── Protected route ───────────────────────────────────────────────────────────
app.get('/api/pro', (_req, res) => {
  res.json({
    ok: true,
    plan: 'pro',
    network: NETWORK_ID,
    token: USDC.symbol,
    tokenAddress: USDC.address,
  })
})

// ── Subscription details (read by buyer App.tsx on load) ─────────────────────
app.get('/api/subscription', (_req, res) => {
  // TODO: validate Bearer JWT, look up vendor+client in DB, return SubscriptionDetails
  res.json({
    status: 'inactive',
    plan: 'Pro',
    amount: SUBSCRIPTION_AMOUNT_ATOMIC,
    token: USDC.symbol,
    tokenAddress: USDC.address,
    vendorContract: '',
    returnUrl: null,
    webhookUrl: null,
    vendor: 'Demo Vendor',
    nextDate: null,
    paymentMethod: null,
    billingInfo: null,
    invoices: [],
  })
})

// ── Cancel subscription ───────────────────────────────────────────────────────
app.post('/api/subscription/cancel', (_req, res) => {
  // TODO: validate JWT, update DB record, fire SUBSCRIPTION_CANCELLED webhook
  res.json({ ok: true })
})

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    network: NETWORK_ID,
    token: USDC.symbol,
    tokenAddress: USDC.address,
    price: SUBSCRIPTION_PRICE,
  })
})

app.listen(PORT, () => {
  console.log(
    `Seller server listening on :${PORT} (USDC ${USDC.address} on ${NETWORK_ID})`,
  )
})
