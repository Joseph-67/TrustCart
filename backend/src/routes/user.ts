import { Router } from 'express'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { authenticate, type AuthRequest } from '../middleware/authenticate'
import { isValidPublicKey } from '../lib/stellar'
import { AppError } from '../middleware/errorHandler'

const router = Router()

router.use(authenticate)

// ── GET /api/users/me ──────────────────────────────────────────────────────
router.get('/me', async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: { roles: true },
    })
    res.json({ user: sanitize(user) })
  } catch (err) {
    next(err)
  }
})

// ── PATCH /api/users/me ────────────────────────────────────────────────────
router.patch('/me', async (req: AuthRequest, res, next) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(100).optional(),
      avatarUrl: z.string().url().optional(),
    })
    const data = schema.parse(req.body)

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data,
      include: { roles: true },
    })
    res.json({ user: sanitize(user) })
  } catch (err) {
    next(err)
  }
})

// ── PATCH /api/users/me/wallet ─────────────────────────────────────────────
router.patch('/me/wallet', async (req: AuthRequest, res, next) => {
  try {
    const { stellarPublicKey } = z
      .object({ stellarPublicKey: z.string() })
      .parse(req.body)

    if (!isValidPublicKey(stellarPublicKey)) {
      throw new AppError(400, 'Invalid Stellar public key', 'INVALID_KEY')
    }

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { stellarPublicKey },
      include: { roles: true },
    })
    res.json({ user: sanitize(user) })
  } catch (err) {
    next(err)
  }
})

function sanitize(user: any) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    stellarPublicKey: user.stellarPublicKey,
    avatarUrl: user.avatarUrl,
    roles: user.roles?.map((r: any) => r.role) ?? [],
    createdAt: user.createdAt,
  }
}

export default router
