import { Router } from 'express'
import {
  createTransactionRequestSchema,
  transactionSchema,
  transactionsQuerySchema,
  updateTransactionRequestSchema,
} from '@so-tien/shared/transactions'
import { createRequireAuth, createRequireSameOriginForCookie } from '../auth/middleware.js'
import type { ApiConfig } from '../config.js'
import type { Database } from '../db.js'
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from './service.js'

export function createTransactionsRouter(config: ApiConfig, db: Database) {
  const router = Router()

  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
    next()
  })

  router.use(createRequireAuth(config, db))

  router.get('/', async (req, res) => {
    const parsedQuery = transactionsQuerySchema.safeParse(req.query)
    if (!parsedQuery.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await listTransactions(db, req.user!.id, parsedQuery.data)
    if (result.status === 'INVALID_REQUEST') {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    res.json(result.data)
  })

  router.get('/:id', async (req, res) => {
    const parsedId = transactionSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await getTransaction(db, req.user!.id, parsedId.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    res.json(result.transaction)
  })

  router.post('/', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsed = createTransactionRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await createTransaction(db, req.user!.id, parsed.data)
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
    res.status(201).json(result.transaction)
  })

  router.patch('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = transactionSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const parsedBody = updateTransactionRequestSchema.safeParse(req.body)
    if (!parsedBody.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await updateTransaction(db, req.user!.id, parsedId.data, parsedBody.data)
    if (result.status === 'INVALID_REQUEST') {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    res.json(result.transaction)
  })

  router.delete('/:id', createRequireSameOriginForCookie(config), async (req, res) => {
    const parsedId = transactionSchema.shape.id.safeParse(req.params.id)
    if (!parsedId.success) {
      res.status(400).json({ error: 'INVALID_REQUEST' })
      return
    }
    const result = await deleteTransaction(db, req.user!.id, parsedId.data)
    if (result.status === 'NOT_FOUND') {
      res.status(404).json({ error: 'NOT_FOUND' })
      return
    }
    res.json(result.result)
  })

  return router
}
