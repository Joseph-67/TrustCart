import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { AppError } from './errorHandler'

export interface AuthRequest extends Request {
  user?: {
    id: string
    email: string
    roles: string[]
  }
}

export function authenticate(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization

  if (!authHeader?.startsWith('Bearer ')) {
    throw new AppError(401, 'No token provided', 'AUTH_MISSING')
  }

  const token = authHeader.slice(7)

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET ?? 'dev-secret-change-me',
    ) as { sub: string; email: string; roles: string[] }

    req.user = {
      id: payload.sub,
      email: payload.email,
      roles: payload.roles,
    }
    next()
  } catch {
    throw new AppError(401, 'Invalid or expired token', 'AUTH_INVALID')
  }
}

/** Require at least one of the specified roles. */
export function requireRole(...roles: string[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated', 'AUTH_MISSING')
    }
    const hasRole = roles.some((r) => req.user!.roles.includes(r))
    if (!hasRole) {
      throw new AppError(403, 'Insufficient permissions', 'AUTH_FORBIDDEN')
    }
    next()
  }
}
