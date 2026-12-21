import { Router } from 'express'
import { z } from 'zod'
import { v4 as uuid } from 'uuid'
import prisma from '../lib/prisma'
import { authenticate, type AuthRequest } from '../middleware/authenticate'
import { AppError } from '../middleware/errorHandler'

const router = Router()

// All escrow routes require authentication
router.use(authenticate)

// ── Schemas ────────────────────────────────────────────────────────────────
// Accept empty string, undefined, or any date-like string.
// datetime-local inputs produce "2024-12-20T10:30" (no seconds/timezone).
// We coerce to full ISO 8601 so Zod's .datetime() is satisfied.
const optionalDatetime = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined
    if (typeof v !== 'string') return v
    // Already full ISO
    if (v.includes('Z') || /[+-]\d{2}:\d{2}$/.test(v)) return v
    // datetime-local format: "2024-12-20T10:30" or "2024-12-20T10:30:00"
    // Append seconds if missing, then append Z
    const withSeconds = v.length === 16 ? v + ':00' : v
    return withSeconds + '.000Z'
  },
  z.string().datetime().optional(),
)

const createEscrowSchema = z.object({
  category: z.enum(['MARKETPLACE', 'FREELANCE', 'SERVICE']),
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  amount: z.string().regex(/^\d+(\.\d{1,7})?$/, 'Invalid XLM amount'),
  counterpartyEmail: z.string().email(),
  counterpartyRole: z.enum([
    'BUYER',
    'SELLER',
    'CLIENT',
    'FREELANCER',
    'SERVICE_PROVIDER',
  ]),
  expiresAt: optionalDatetime,
  milestones: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().optional(),
        amount: z.string().regex(/^\d+(\.\d{1,7})?$/),
        dueDate: optionalDatetime,
      }),
    )
    .optional(),
})

const statusSchema = z.object({
  status: z.enum([
    'FUNDED',
    'IN_PROGRESS',
    'RELEASED',
    'REFUNDED',
    'CANCELLED',
    'DISPUTED',
  ]),
  txHash: z.string().optional(),
})

// ── Serialisers ────────────────────────────────────────────────────────────
function party(user: any, role: string) {
  return {
    userId: user.id,
    role,
    fullName: user.fullName,
    email: user.email,
    stellarPublicKey: user.stellarPublicKey ?? undefined,
  }
}

function serializeEscrow(e: any) {
  return {
    id: e.id,
    contractId: e.contractId ?? undefined,
    category: e.category,
    title: e.title,
    description: e.description ?? undefined,
    amount: e.amount,
    currency: e.currency,
    status: e.status,
    initiator: party(e.initiator, e.initiatorRole),
    counterparty: party(e.counterparty, e.counterpartyRole),
    milestones: e.milestones ?? [],
    events: e.events ?? [],
    expiresAt: e.expiresAt?.toISOString(),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    txHash: e.txHash ?? undefined,
  }
}

const PARTY_INCLUDE = {
  initiator: { select: { id: true, fullName: true, email: true, stellarPublicKey: true } },
  counterparty: { select: { id: true, fullName: true, email: true, stellarPublicKey: true } },
}

// ── GET /api/escrow (list, with filters) ───────────────────────────────────
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const status = req.query.status as string | undefined
    const category = req.query.category as string | undefined

    const escrows = await prisma.escrow.findMany({
      where: {
        OR: [
          { initiatorId: req.user!.id },
          { counterpartyId: req.user!.id },
        ],
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
      },
      include: {
        ...PARTY_INCLUDE,
        milestones: true,
        events: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json({ escrows: escrows.map(serializeEscrow) })
  } catch (err) {
    next(err)
  }
})

// ── POST /api/escrow ───────────────────────────────────────────────────────
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const data = createEscrowSchema.parse(req.body)

    // Trim whitespace that browsers sometimes add
    const counterpartyEmail = data.counterpartyEmail.trim().toLowerCase()

    const counterparty = await prisma.user.findUnique({
      where: { email: counterpartyEmail },
      select: { id: true, fullName: true, email: true, stellarPublicKey: true },
    })
    if (!counterparty) {
      throw new AppError(404, `No TrustCart account found for "${counterpartyEmail}". They must register first.`, 'USER_NOT_FOUND')
    }
    if (counterparty.id === req.user!.id) {
      throw new AppError(400, 'You cannot create an escrow with yourself.', 'SELF_ESCROW')
    }

    // contractId is null until the buyer deploys + initializes + funds on-chain
    const escrow = await prisma.escrow.create({
      data: {
        id: uuid(),
        category: data.category,
        title: data.title,
        description: data.description,
        amount: data.amount,
        currency: 'XLM',
        status: 'PENDING',
        contractId: undefined,
        initiatorId: req.user!.id,
        initiatorRole: deriveInitiatorRole(data.category),
        counterpartyId: counterparty.id,
        counterpartyRole: data.counterpartyRole,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
        milestones: data.milestones
          ? {
              create: data.milestones.map((m) => ({
                id: uuid(),
                title: m.title,
                description: m.description,
                amount: m.amount,
                dueDate: m.dueDate ? new Date(m.dueDate) : undefined,
                status: 'PENDING',
              })),
            }
          : undefined,
        events: {
          create: {
            id: uuid(),
            actorId: req.user!.id,
            type: 'ESCROW_CREATED',
            metadata: JSON.stringify({ category: data.category, amount: data.amount }),
          },
        },
      },
      include: {
        ...PARTY_INCLUDE,
        milestones: true,
        events: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })

    res.status(201).json({ escrow: serializeEscrow(escrow) })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/escrow/:id ────────────────────────────────────────────────────
router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const escrow = await prisma.escrow.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        ...PARTY_INCLUDE,
        milestones: true,
        transactions: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })

    if (escrow.initiatorId !== req.user!.id && escrow.counterpartyId !== req.user!.id) {
      throw new AppError(403, 'Access denied', 'AUTH_FORBIDDEN')
    }

    res.json({ escrow: serializeEscrow(escrow) })
  } catch (err) {
    next(err)
  }
})

// ── PATCH /api/escrow/:id/contract ── stamp the deployed contract ID ──────
router.patch('/:id/contract', async (req: AuthRequest, res, next) => {
  try {
    const { contractId } = z.object({
      contractId: z.string().regex(/^C[A-Z2-7]{55}$/, 'Invalid Soroban contract ID'),
    }).parse(req.body)

    const escrow = await prisma.escrow.findUniqueOrThrow({
      where: { id: req.params.id },
    })

    if (escrow.initiatorId !== req.user!.id) {
      throw new AppError(403, 'Only the escrow initiator can set the contract ID', 'AUTH_FORBIDDEN')
    }
    if (escrow.contractId) {
      throw new AppError(409, 'Contract ID already set', 'ALREADY_SET')
    }

    const updated = await prisma.escrow.update({
      where: { id: req.params.id },
      data: {
        contractId,
        events: {
          create: {
            id: uuid(),
            actorId: req.user!.id,
            type: 'CONTRACT_DEPLOYED',
            metadata: JSON.stringify({ contractId }),
          },
        },
      },
      include: {
        ...PARTY_INCLUDE,
        milestones: true,
        events: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })

    res.json({ escrow: serializeEscrow(updated) })
  } catch (err) {
    next(err)
  }
})

// ── PATCH /api/escrow/:id/status ──────────────────────────────────────────
router.patch('/:id/status', async (req: AuthRequest, res, next) => {
  try {
    const { status, txHash } = statusSchema.parse(req.body)

    const escrow = await prisma.escrow.findUniqueOrThrow({
      where: { id: req.params.id },
      include: PARTY_INCLUDE,
    })

    if (escrow.initiatorId !== req.user!.id && escrow.counterpartyId !== req.user!.id) {
      throw new AppError(403, 'Access denied', 'AUTH_FORBIDDEN')
    }

    // Validate the state transition
    assertTransition(escrow.status, status)

    // Map status → event/transaction type labels
    const eventType = `STATUS_CHANGED_TO_${status}`
    const txType =
      status === 'FUNDED' ? 'FUND' :
      status === 'RELEASED' ? 'RELEASE' :
      status === 'REFUNDED' ? 'REFUND' :
      status === 'DISPUTED' ? 'DISPUTE' :
      null

    const updated = await prisma.escrow.update({
      where: { id: req.params.id },
      data: {
        status,
        txHash: txHash ?? escrow.txHash,
        events: {
          create: {
            id: uuid(),
            actorId: req.user!.id,
            type: eventType,
            metadata: JSON.stringify({ status, txHash }),
          },
        },
        // Record an on-chain transaction row whenever we have a txHash
        ...(txType && txHash
          ? {
              transactions: {
                create: {
                  id: uuid(),
                  type: txType,
                  txHash,
                  amount: escrow.amount,
                  currency: escrow.currency,
                  fromAddress:
                    status === 'REFUNDED'
                      ? escrow.counterparty.stellarPublicKey ?? escrow.contractId ?? ''
                      : escrow.initiator.stellarPublicKey ?? '',
                  toAddress:
                    status === 'RELEASED'
                      ? escrow.counterparty.stellarPublicKey ?? ''
                      : escrow.initiator.stellarPublicKey ?? '',
                  memo: `${escrow.title} — ${txType}`,
                },
              },
            }
          : {}),
      },
      include: {
        ...PARTY_INCLUDE,
        milestones: true,
        events: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })

    res.json({ escrow: serializeEscrow(updated) })
  } catch (err) {
    next(err)
  }
})

// ── Helpers ────────────────────────────────────────────────────────────────
function deriveInitiatorRole(category: string): string {
  if (category === 'MARKETPLACE') return 'BUYER'
  return 'CLIENT'
}

/** Enforce the escrow state machine on the API side too. */
const ALLOWED: Record<string, string[]> = {
  PENDING:    ['FUNDED', 'CANCELLED'],
  FUNDED:     ['RELEASED', 'DISPUTED', 'IN_PROGRESS'],
  IN_PROGRESS: ['RELEASED', 'DISPUTED'],
  DISPUTED:   ['RELEASED', 'REFUNDED'],
  RELEASED:   [],
  REFUNDED:   [],
  CANCELLED:  [],
  COMPLETED:  [],
}

function assertTransition(from: string, to: string): void {
  const allowed = ALLOWED[from] ?? []
  if (!allowed.includes(to)) {
    throw new AppError(
      400,
      `Illegal transition: ${from} → ${to}`,
      'BAD_TRANSITION',
    )
  }
}

export default router

// ── PATCH /api/escrow/:id/milestones/:mid/status ──────────────────────────
router.patch('/:id/milestones/:mid/status', async (req: AuthRequest, res, next) => {
  try {
    const { status } = z.object({
      status: z.enum(['SUBMITTED', 'APPROVED', 'RELEASED']),
    }).parse(req.body)

    const escrow = await prisma.escrow.findUniqueOrThrow({
      where: { id: req.params.id },
      include: PARTY_INCLUDE,
    })

    if (escrow.initiatorId !== req.user!.id && escrow.counterpartyId !== req.user!.id) {
      throw new AppError(403, 'Access denied', 'AUTH_FORBIDDEN')
    }

    // Only the counterparty (seller/freelancer) can submit; only initiator can approve/release
    const isInitiator    = escrow.initiatorId === req.user!.id
    const isCounterparty = escrow.counterpartyId === req.user!.id

    if (status === 'SUBMITTED' && !isCounterparty) {
      throw new AppError(403, 'Only the counterparty can submit a milestone', 'AUTH_FORBIDDEN')
    }
    if ((status === 'APPROVED' || status === 'RELEASED') && !isInitiator) {
      throw new AppError(403, 'Only the escrow initiator can approve milestones', 'AUTH_FORBIDDEN')
    }

    const milestone = await prisma.milestone.update({
      where: { id: req.params.mid, escrowId: req.params.id },
      data: { status },
    })

    // Log the milestone event on the parent escrow
    await prisma.escrowEvent.create({
      data: {
        id: uuid(),
        escrowId: req.params.id,
        actorId: req.user!.id,
        type: `MILESTONE_${status}`,
        metadata: JSON.stringify({ milestoneId: req.params.mid, title: milestone.title }),
      },
    })

    res.json({ milestone })
  } catch (err) {
    next(err)
  }
})
