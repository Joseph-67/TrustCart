import { Router } from 'express'
import prisma from '../lib/prisma'
import { authenticate, type AuthRequest } from '../middleware/authenticate'

const router = Router()

router.use(authenticate)

// ── GET /api/transactions ──────────────────────────────────────────────────
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const page = parseInt((req.query.page as string) ?? '1', 10)
    const limit = Math.min(parseInt((req.query.limit as string) ?? '20', 10), 100)
    const skip = (page - 1) * limit

    const [transactions, total] = await Promise.all([
      prisma.escrowTransaction.findMany({
        where: {
          escrow: {
            OR: [
              { initiatorId: req.user!.id },
              { counterpartyId: req.user!.id },
            ],
          },
        },
        include: {
          escrow: { select: { id: true, title: true, category: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.escrowTransaction.count({
        where: {
          escrow: {
            OR: [
              { initiatorId: req.user!.id },
              { counterpartyId: req.user!.id },
            ],
          },
        },
      }),
    ])

    res.json({
      transactions,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/transactions/:id ──────────────────────────────────────────────
router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const tx = await prisma.escrowTransaction.findUniqueOrThrow({
      where: { id: req.params.id },
      include: {
        escrow: {
          include: {
            initiator: { select: { id: true, fullName: true, email: true } },
            counterparty: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    })
    res.json({ transaction: tx })
  } catch (err) {
    next(err)
  }
})

export default router
