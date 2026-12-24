import { Router } from 'express'
import {
  accountSchema,
  createAccountRequestSchema,
  updateAccountRequestSchema,
} from '@so-tien/shared/accounts'
import { createRequireAuth, createRequireSameOriginForCookie } from '../auth/middleware.js'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import { createAccount, deleteAccount, listAccounts, updateAccount } from './service.js'

export function createAccountsRouter(config: ApiConfig, db: Database) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    next()
  })

  router.use(createRequireAuth(config, db))

  router.get('/', async (req, res) => {
    const data = await listAccounts(db, req.user!.id)
    res.json(data)
  })

  router.post('/', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsed = createAccountRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await createAccount(db, req.user!.id, parsed.data)
    if (result.status === 'CONFLICT') {
      res.status(409).json({ error: 'CONFLICT' })
      return
    }
    res.status(201).json(result.account)
  })

  router.patch('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = accountSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const parsedBody = updateAccountRequestSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await updateAccount(db, req.user!.id, parsedId.data, parsedBody.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    res.json(result.account)
  })

  router.delete('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = accountSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await deleteAccount(db, req.user!.id, parsedId.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    res.json(result.result)
  })

  return router
}
