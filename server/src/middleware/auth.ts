import type { NextFunction, Request, Response } from 'express'
import { fromNodeHeaders } from 'better-auth/node'
import { auth } from '../auth.js'

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>

declare global {
  namespace Express {
    interface Request {
      user?: Session['user']
      session?: Session['session']
    }
  }
}

async function getSession(req: Request): Promise<Session | null> {
  return auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = await getSession(req)
  if (!session) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  req.user = session.user
  req.session = session.session
  next()
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = await getSession(req)
  if (!session) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }
  if (session.user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden' })
    return
  }
  req.user = session.user
  req.session = session.session
  next()
}
