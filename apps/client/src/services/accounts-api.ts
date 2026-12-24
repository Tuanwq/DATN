import {
  accountErrorResponseSchema,
  accountSchema,
  accountsListResponseSchema,
  deleteAccountResponseSchema,
  type Account,
  type AccountErrorCode,
  type AccountsListResponse,
  type CreateAccountRequest,
  type DeleteAccountResponse,
  type UpdateAccountRequest,
} from '@so-tien/shared/accounts'
import { Platform } from 'react-native'
import { readToken } from '@/services/session-storage'

const platform = Platform.OS === 'web' ? 'web' : 'android'
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export class AccountsApiError extends Error {
  constructor(readonly code: AccountErrorCode | 'NETWORK_ERROR' | 'API_NOT_CONFIGURED' | 'STORAGE_ERROR') {
    super(code)
  }
}

function getAccountsApiUrl() {
  const configured = platform === 'web'
    ? process.env.EXPO_PUBLIC_WEB_API_URL
    : process.env.EXPO_PUBLIC_ANDROID_API_URL
  if (!configured && platform === 'web') return '/api/accounts'
  let url: URL
  try {
    url = new URL(configured ?? '')
  } catch {
    throw new AccountsApiError('API_NOT_CONFIGURED')
  }
  const localWebPreview = platform === 'web' && typeof window !== 'undefined' &&
    localHosts.has(url.hostname) && window.location.hostname === url.hostname
  const allowHttp = localWebPreview || (__DEV__ && platform === 'android')
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    throw new AccountsApiError('API_NOT_CONFIGURED')
  }
  if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new AccountsApiError('API_NOT_CONFIGURED')
  }
  return `${url.origin}/api/accounts`
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } },
  body?: unknown,
): Promise<T> {
  const url = `${getAccountsApiUrl()}${path}`
  let token: string | null = null
  if (platform === 'android') {
    try {
      token = await readToken()
    } catch {
      throw new AccountsApiError('STORAGE_ERROR')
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
      throw new AccountsApiError(accountErrorResponseSchema.safeParse(data).data?.error ?? 'SERVER_ERROR')
    }
    const parsed = schema.safeParse(data)
    if (!parsed.success) throw new AccountsApiError('SERVER_ERROR')
    return parsed.data
  } catch (error) {
    if (error instanceof AccountsApiError) throw error
    throw new AccountsApiError('NETWORK_ERROR')
  } finally {
    clearTimeout(timeout)
  }
}

export function fetchAccounts(): Promise<AccountsListResponse> {
  return request('', 'GET', accountsListResponseSchema)
}

export function createAccount(input: CreateAccountRequest): Promise<Account> {
  return request('', 'POST', accountSchema, input)
}

export function updateAccount(id: string, input: UpdateAccountRequest): Promise<Account> {
  return request(`/${encodeURIComponent(id)}`, 'PATCH', accountSchema, input)
}

export function deleteAccount(id: string): Promise<DeleteAccountResponse> {
  return request(`/${encodeURIComponent(id)}`, 'DELETE', deleteAccountResponseSchema)
}
