import {
  createTransactionRequestSchema,
  deleteTransactionResponseSchema,
  transactionErrorResponseSchema,
  transactionSchema,
  transactionsListResponseSchema,
  transactionsQuerySchema,
  updateTransactionRequestSchema,
  type CreateTransactionRequest,
  type DeleteTransactionResponse,
  type Transaction,
  type TransactionErrorCode,
  type TransactionsListResponse,
  type TransactionsQuery,
  type UpdateTransactionRequest,
} from '@so-tien/shared/transactions'
import { Platform } from 'react-native'
import { readToken } from '@/services/session-storage'

const platform = Platform.OS === 'web' ? 'web' : 'android'
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export class TransactionsApiError extends Error {
  constructor(
    readonly code:
      | TransactionErrorCode
      | 'NETWORK_ERROR'
      | 'API_NOT_CONFIGURED'
      | 'STORAGE_ERROR',
  ) {
    super(code)
  }
}

function getTransactionsApiUrl() {
  const configured = platform === 'web'
    ? process.env.EXPO_PUBLIC_WEB_API_URL
    : process.env.EXPO_PUBLIC_ANDROID_API_URL
  if (!configured && platform === 'web') return '/api/transactions'
  let url: URL
  try {
    url = new URL(configured ?? '')
  } catch {
    throw new TransactionsApiError('API_NOT_CONFIGURED')
  }
  const localWebPreview = platform === 'web' && typeof window !== 'undefined' &&
    localHosts.has(url.hostname) && window.location.hostname === url.hostname
  const allowHttp = localWebPreview || (__DEV__ && platform === 'android')
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    throw new TransactionsApiError('API_NOT_CONFIGURED')
  }
  if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new TransactionsApiError('API_NOT_CONFIGURED')
  }
  return `${url.origin}/api/transactions`
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } },
  body?: unknown,
): Promise<T> {
  const url = `${getTransactionsApiUrl()}${path}`
  let token: string | null = null
  if (platform === 'android') {
    try {
      token = await readToken()
    } catch {
      throw new TransactionsApiError('STORAGE_ERROR')
    }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15_000)
  try {
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(url, {
      method,
      headers,
      credentials: platform === 'web' ? 'include' : 'omit',
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const data: unknown = await response.json().catch(() => undefined)
    if (!response.ok) {
      throw new TransactionsApiError(
        transactionErrorResponseSchema.safeParse(data).data?.error ?? 'SERVER_ERROR',
      )
    }
    const parsed = schema.safeParse(data)
    if (!parsed.success) throw new TransactionsApiError('SERVER_ERROR')
    return parsed.data
  } catch (error) {
    if (error instanceof TransactionsApiError) throw error
    throw new TransactionsApiError('NETWORK_ERROR')
  } finally {
    clearTimeout(timeout)
  }
}

export function fetchTransactions(query: TransactionsQuery = {}): Promise<TransactionsListResponse> {
  const parsed = transactionsQuerySchema.safeParse(query)
  if (!parsed.success) {
    return Promise.reject(new TransactionsApiError('INVALID_REQUEST'))
  }
  const params = new URLSearchParams()
  const data = parsed.data
  if (data.from) params.set('from', data.from)
  if (data.to) params.set('to', data.to)
  if (data.type) params.set('type', data.type)
  if (data.categoryId) params.set('categoryId', data.categoryId)
  if (data.accountId) params.set('accountId', data.accountId)
  if (data.q) params.set('q', data.q)
  if (data.cursor) params.set('cursor', data.cursor)
  if (query.limit !== undefined) params.set('limit', String(data.limit))
  const qs = params.toString()
  return request(qs ? `?${qs}` : '', 'GET', transactionsListResponseSchema)
}

export function fetchTransaction(id: string): Promise<Transaction> {
  return request(`/${encodeURIComponent(id)}`, 'GET', transactionSchema)
}

const transactionChangeListeners = new Set<() => void>()

export function subscribeTransactionsChanged(listener: () => void): () => void {
  transactionChangeListeners.add(listener)
  return () => {
    transactionChangeListeners.delete(listener)
  }
}

function notifyTransactionsChanged() {
  for (const listener of transactionChangeListeners) {
    listener()
  }
}

export async function createTransaction(input: CreateTransactionRequest): Promise<Transaction> {
  const parsed = createTransactionRequestSchema.safeParse(input)
  if (!parsed.success) {
    throw new TransactionsApiError('INVALID_REQUEST')
  }
  const created = await request('', 'POST', transactionSchema, parsed.data)
  notifyTransactionsChanged()
  return created
}

export async function updateTransaction(id: string, input: UpdateTransactionRequest): Promise<Transaction> {
  const parsed = updateTransactionRequestSchema.safeParse(input)
  if (!parsed.success) {
    throw new TransactionsApiError('INVALID_REQUEST')
  }
  const updated = await request(`/${encodeURIComponent(id)}`, 'PATCH', transactionSchema, parsed.data)
  notifyTransactionsChanged()
  return updated
}

export async function deleteTransaction(id: string): Promise<DeleteTransactionResponse> {
  const deleted = await request(`/${encodeURIComponent(id)}`, 'DELETE', deleteTransactionResponseSchema)
  notifyTransactionsChanged()
  return deleted
}
