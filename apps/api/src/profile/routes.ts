import { Router } from 'express'
import { updateProfileRequestSchema } from '@so-tien/shared/profile'
import { createRequireAuth, createRequireSameOriginForCookie } from '../auth/middleware.js'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import { getOrCreateProfile, updateProfile } from './service.js'

export function createProfileRouter(config: ApiConfig, db: Database) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    next()
  })

  router.use(createRequireAuth(config, db))

  router.get('/', async (req, res) => {
    const profile = await getOrCreateProfile(db, req.user!.id)
    res.json(profile)
  })

  router.patch('/', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsed = updateProfileRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const updated = await updateProfile(db, req.user!.id, parsed.data)
    res.json(updated)
  })

  return router
}
