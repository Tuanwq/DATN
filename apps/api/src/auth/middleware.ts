import { parse } from 'cookie'
import type { Request, RequestHandler } from 'express'
import { authTokenSchema, type AuthSession } from '@so-tien/shared/auth'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import { findSession } from './sessions.js'

declare global {
  namespace Express {
    interface Request {
      user?: AuthSession['user']
    }
  }
}

export function readSessionAuth(req: Request, sessionCookie: string): { token?: string; transport: 'bearer' | 'cookie' } {
  if (req.headers.authorization !== undefined) {
    if (req.headers.origin) return { transport: 'bearer' }
    const match = /^Bearer (\S+)$/i.exec(req.headers.authorization)
    const token = authTokenSchema.safeParse(match?.[1]).data
    return token ? { token, transport: 'bearer' } : { transport: 'bearer' }
  }
  const token = authTokenSchema.safeParse(parse(req.headers.cookie ?? '')[sessionCookie]).data
  return token ? { token, transport: 'cookie' } : { transport: 'cookie' }
}

export function createRequireAuth(config: ApiConfig, db: Database): RequestHandler {
  const sessionCookie = `${config.secureCookies ? '__Host-' : ''}sotien_session`
  return async (req, res, next) => {
    const { token, transport } = readSessionAuth(req, sessionCookie)
    const session = token ? await findSession(db, token) : null
    if (!session) {
      res.status(401).json({ error: 'UNAUTHENTICATED' })
      return
    }
    req.user = session.user
    res.locals.session = session
    res.locals.authTransport = transport
    next()
  }
}

export function createRequireSameOriginForCookie(config: ApiConfig): RequestHandler {
  return (req, res, next) => {
    if (res.locals.authTransport !== 'bearer' && req.headers.origin !== config.webOrigin) {
      res.status(403).json({ error: 'FORBIDDEN' })
      return
    }
    next()
  }
}
