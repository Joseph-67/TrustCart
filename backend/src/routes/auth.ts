import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import prisma from '../lib/prisma'
import { signToken } from '../lib/jwt'
import { AppError } from '../middleware/errorHandler'
import { authenticate, type AuthRequest } from '../middleware/authenticate'

const router = Router()

// ── Schemas ────────────────────────────────────────────────────────────────
const signUpSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  password: z
    .string()
    .min(8)
    .regex(/[A-Z]/)
    .regex(/[0-9]/),
})

const signInSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

// ── POST /api/auth/signup ──────────────────────────────────────────────────
router.post('/signup', async (req, res, next) => {
  try {
    const { fullName, email: rawEmail, password } = signUpSchema.parse(req.body)
    const email = rawEmail.trim().toLowerCase()

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) throw new AppError(409, 'Email already registered', 'EMAIL_TAKEN')

    const passwordHash = await bcrypt.hash(password, 12)

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        roles: { create: [{ role: 'BUYER' }] },
      },
      include: { roles: true },
    })

    const token = signToken({
      sub: user.id,
      email: user.email,
      roles: user.roles.map((r) => r.role),
    })

    res.status(201).json({
      token,
      user: sanitizeUser(user),
    })
  } catch (err) {
    next(err)
  }
})

// ── POST /api/auth/signin ──────────────────────────────────────────────────
router.post('/signin', async (req, res, next) => {
  try {
    const { email: rawEmail, password } = signInSchema.parse(req.body)
    const email = rawEmail.trim().toLowerCase()

    const user = await prisma.user.findUnique({
      where: { email },
      include: { roles: true },
    })

    if (!user) throw new AppError(401, 'Invalid credentials', 'AUTH_INVALID')

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) throw new AppError(401, 'Invalid credentials', 'AUTH_INVALID')

    const token = signToken({
      sub: user.id,
      email: user.email,
      roles: user.roles.map((r) => r.role),
    })

    res.json({ token, user: sanitizeUser(user) })
  } catch (err) {
    next(err)
  }
})

// ── GET /api/auth/me ───────────────────────────────────────────────────────
router.get('/me', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      include: { roles: true },
    })
    res.json({ user: sanitizeUser(user) })
  } catch (err) {
    next(err)
  }
})

// ── POST /api/auth/reset-password ─────────────────────────────────────────
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().email() }).parse(req.body)
    // TODO: Send password reset email via SendGrid/Resend in production.
    // For now, acknowledge the request without leaking whether the email exists.
    console.log(`[AUTH] Password reset requested for: ${email}`)
    res.json({ message: 'If that email exists, a reset link has been sent.' })
  } catch (err) {
    next(err)
  }
})

// ── POST /api/auth/change-password (authenticated) ────────────────────────
router.post('/change-password', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const { currentPassword, newPassword } = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
    }).parse(req.body)

    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } })
    const valid = await bcrypt.compare(currentPassword, user.passwordHash)
    if (!valid) throw new AppError(401, 'Current password is incorrect', 'WRONG_PASSWORD')

    const newHash = await bcrypt.hash(newPassword, 12)
    await prisma.user.update({ where: { id: req.user!.id }, data: { passwordHash: newHash } })
    res.json({ message: 'Password updated successfully' })
  } catch (err) {
    next(err)
  }
})

// ── Helpers ────────────────────────────────────────────────────────────────
function sanitizeUser(user: any) {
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
