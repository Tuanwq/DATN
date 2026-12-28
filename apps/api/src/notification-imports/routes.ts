import { Router } from 'express'
import {
  confirmNotificationImportRequestSchema,
  createNotificationImportRequestSchema,
  notificationImportSchema,
  notificationImportsQuerySchema,
} from '@so-tien/shared/notification-imports'
import { createRequireAuth, createRequireSameOriginForCookie } from '../auth/middleware.js'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import {
  confirmNotificationImport,
  createNotificationImport,
  ignoreNotificationImport,
  listNotificationImports,
} from './service.js'

export function createNotificationImportsRouter(config: ApiConfig, db: Database) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    next()
  })

  router.use(createRequireAuth(config, db))

  router.get('/', async (req, res) => {
    const parsedQuery = notificationImportsQuerySchema.safeParse(req.query)
    if (!parsedQuery.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const data = await listNotificationImports(db, req.user!.id, parsedQuery.data)
    res.json(data)
  })

  router.post('/', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsed = createNotificationImportRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await createNotificationImport(db, req.user!.id, parsed.data)
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    if (result.status === 'DEDUPLICATED') {
      res.status(200).json(result.data)
      return
    }
    res.status(201).json(result.data)
  })

  router.post('/:id/confirm', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = notificationImportSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const parsedBody = confirmNotificationImportRequestSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await confirmNotificationImport(
      db,
      req.user!.id,
      parsedId.data,
      parsedBody.data,
    )
    if (result.status === 'INVALID_REQUEST') {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    res.json(result.data)
  })

  router.post('/:id/ignore', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = notificationImportSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await ignoreNotificationImport(db, req.user!.id, parsedId.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    res.json(result.data)
  })

  return router
}
