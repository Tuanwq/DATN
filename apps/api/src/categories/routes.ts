import { Router } from 'express'
import {
  categorySchema,
  createCategoryRequestSchema,
  updateCategoryRequestSchema,
} from '@so-tien/shared/categories'
import { createRequireAuth, createRequireSameOriginForCookie } from '../auth/middleware.js'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import { createCategory, deleteCategory, listCategories, updateCategory } from './service.js'

export function createCategoriesRouter(config: ApiConfig, db: Database) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    next()
  })

  router.use(createRequireAuth(config, db))

  router.get('/', async (req, res) => {
    const data = await listCategories(db, req.user!.id)
    res.json(data)
  })

  router.post('/', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsed = createCategoryRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await createCategory(db, req.user!.id, parsed.data)
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    res.status(201).json(result.category)
  })

  router.patch('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = categorySchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const parsedBody = updateCategoryRequestSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await updateCategory(db, req.user!.id, parsedId.data, parsedBody.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    if (result.status === 'FORBIDDEN') {
      res.status(403).json({ error: 'FORBIDDEN' })
      return
    }
    res.json(result.category)
  })

  router.delete('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = categorySchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await deleteCategory(db, req.user!.id, parsedId.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    if (result.status === 'FORBIDDEN') {
      res.status(403).json({ error: 'FORBIDDEN' })
      return
    }
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    res.json(result.result)
  })

  return router
}
