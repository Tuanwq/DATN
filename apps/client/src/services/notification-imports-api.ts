import {
  confirmNotificationImportResponseSchema,
  createNotificationImportResponseSchema,
  ignoreNotificationImportResponseSchema,
  notificationImportErrorResponseSchema,
  notificationImportsListResponseSchema,
  type ConfirmNotificationImportRequest,
  type ConfirmNotificationImportResponse,
  type CreateNotificationImportRequest,
  type CreateNotificationImportResponse,
  type IgnoreNotificationImportResponse,
  type NotificationImportErrorCode,
  type NotificationImportStatus,
  type NotificationImportsListResponse,
} from '@so-tien/shared/notification-imports'
import { Platform } from 'react-native'
import { readToken } from '@/services/session-storage'

const platform = Platform.OS === 'web' ? 'web' : 'android'
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export class NotificationImportsApiError extends Error {
  constructor(
    readonly code:
      | NotificationImportErrorCode
      | 'NETWORK_ERROR'
      | 'API_NOT_CONFIGURED'
      | 'STORAGE_ERROR',
  ) {
    super(code)
  }
}

function getNotificationImportsApiUrl() {
  const configured = platform === 'web'
    ? process.env.EXPO_PUBLIC_WEB_API_URL
    : process.env.EXPO_PUBLIC_ANDROID_API_URL
  if (!configured && platform === 'web') return '/api/notification-imports'
  let url: URL
  try {
    url = new URL(configured ?? '')
  } catch {
    throw new NotificationImportsApiError('API_NOT_CONFIGURED')
  }
  const localWebPreview = platform === 'web' && typeof window !== 'undefined' &&
    localHosts.has(url.hostname) && window.location.hostname === url.hostname
  const allowHttp = localWebPreview || (__DEV__ && platform === 'android')
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    throw new NotificationImportsApiError('API_NOT_CONFIGURED')
  }
  if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new NotificationImportsApiError('API_NOT_CONFIGURED')
  }
  return `${url.origin}/api/notification-imports`
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST',
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } },
  body?: unknown,
): Promise<T> {
  const url = `${getNotificationImportsApiUrl()}${path}`
  let token: string | null = null
  if (platform === 'android') {
    try {
      token = await readToken()
    } catch {
      throw new NotificationImportsApiError('STORAGE_ERROR')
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
      throw new NotificationImportsApiError(
        notificationImportErrorResponseSchema.safeParse(data).data?.error ?? 'SERVER_ERROR',
      )
    }
    const parsed = schema.safeParse(data)
    if (!parsed.success) throw new NotificationImportsApiError('SERVER_ERROR')
    return parsed.data
  } catch (error) {
    if (error instanceof NotificationImportsApiError) throw error
    throw new NotificationImportsApiError('NETWORK_ERROR')
  } finally {
    clearTimeout(timeout)
  }
}

export function fetchNotificationImports(
  status?: NotificationImportStatus,
): Promise<NotificationImportsListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return request(query, 'GET', notificationImportsListResponseSchema)
}

export function createNotificationImport(
  input: CreateNotificationImportRequest,
): Promise<CreateNotificationImportResponse> {
  return request('', 'POST', createNotificationImportResponseSchema, input)
}

export function confirmNotificationImport(
  id: string,
  input: ConfirmNotificationImportRequest,
): Promise<ConfirmNotificationImportResponse> {
  return request(`/${encodeURIComponent(id)}/confirm`, 'POST', confirmNotificationImportResponseSchema, input)
}

export function ignoreNotificationImport(
  id: string,
): Promise<IgnoreNotificationImportResponse> {
  return request(`/${encodeURIComponent(id)}/ignore`, 'POST', ignoreNotificationImportResponseSchema)
}
