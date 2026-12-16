import { Router } from 'express'
import { z } from 'zod'
import {
  Horizon,
  Networks,
  TransactionBuilder,
} from '@stellar/stellar-sdk'
import { authenticate, type AuthRequest } from '../middleware/authenticate'
import { AppError } from '../middleware/errorHandler'
import { isValidPublicKey } from '../lib/stellar'

const router = Router()

const PASSPHRASE =
  process.env.STELLAR_NETWORK === 'MAINNET'
    ? Networks.PUBLIC
    : Networks.TESTNET

const horizon = new Horizon.Server(
  process.env.HORIZON_URL ?? 'https://horizon-testnet.stellar.org',
  { allowHttp: false },
)

// All stellar routes require authentication
router.use(authenticate)

// ── GET /api/stellar/account/:publicKey ───────────────────────────────────
router.get('/account/:publicKey', async (req: AuthRequest, res, next) => {
  try {
    const { publicKey } = req.params

    if (!isValidPublicKey(publicKey)) {
      throw new AppError(400, 'Invalid Stellar public key', 'INVALID_KEY')
    }

    const account = await horizon.loadAccount(publicKey)
    const xlmBalance = account.balances.find(
      (b: any) => b.asset_type === 'native',
    )

    res.json({
      publicKey,
      sequence: account.sequence,
      xlmBalance: xlmBalance?.balance ?? '0',
      balances: account.balances,
      subentryCount: account.subentry_count,
    })
  } catch (err: any) {
    if (err?.response?.status === 404) {
      throw new AppError(
        404,
        'Stellar account not found — fund it via Friendbot first',
        'ACCOUNT_NOT_FOUND',
      )
    }
    next(err)
  }
})

// ── GET /api/stellar/transactions/:publicKey ───────────────────────────────
router.get('/transactions/:publicKey', async (req: AuthRequest, res, next) => {
  try {
    const { publicKey } = req.params
    const limit = Math.min(parseInt((req.query.limit as string) ?? '20', 10), 200)

    if (!isValidPublicKey(publicKey)) {
      throw new AppError(400, 'Invalid Stellar public key', 'INVALID_KEY')
    }

    const txs = await horizon
      .transactions()
      .forAccount(publicKey)
      .limit(limit)
      .order('desc')
      .call()

    res.json({ transactions: txs.records })
  } catch (err: any) {
    if (err?.response?.status === 404) {
      res.json({ transactions: [] })
      return
    }
    next(err)
  }
})

// ── POST /api/stellar/submit ───────────────────────────────────────────────
router.post('/submit', async (req: AuthRequest, res, next) => {
  try {
    const { signedXdr } = z.object({ signedXdr: z.string() }).parse(req.body)

    const tx = TransactionBuilder.fromXDR(signedXdr, PASSPHRASE)
    const result = await horizon.submitTransaction(tx)

    res.json({
      hash: result.hash,
      ledger: result.ledger,
      envelopeXdr: result.envelope_xdr,
      resultXdr: result.result_xdr,
    })
  } catch (err: any) {
    const extras = err?.response?.data?.extras
    if (extras?.result_codes) {
      throw new AppError(
        400,
        `Transaction failed: ${JSON.stringify(extras.result_codes)}`,
        'TX_FAILED',
      )
    }
    next(err)
  }
})

export default router
