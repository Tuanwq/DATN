import {
  categoriesListResponseSchema,
  categoryErrorResponseSchema,
  categorySchema,
  deleteCategoryResponseSchema,
  type CategoriesListResponse,
  type Category,
  type CategoryErrorCode,
  type CreateCategoryRequest,
  type DeleteCategoryResponse,
  type UpdateCategoryRequest,
} from '@so-tien/shared/categories'
import { Platform } from 'react-native'
import { readToken } from '@/services/session-storage'

const platform = Platform.OS === 'web' ? 'web' : 'android'
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export class CategoriesApiError extends Error {
  constructor(readonly code: CategoryErrorCode | 'NETWORK_ERROR' | 'API_NOT_CONFIGURED' | 'STORAGE_ERROR') {
    super(code)
  }
}

function getCategoriesApiUrl() {
  const configured = platform === 'web'
    ? process.env.EXPO_PUBLIC_WEB_API_URL
    : process.env.EXPO_PUBLIC_ANDROID_API_URL
  if (!configured && platform === 'web') return '/api/categories'
  let url: URL
  try {
    url = new URL(configured ?? '')
  } catch {
    throw new CategoriesApiError('API_NOT_CONFIGURED')
  }
  const localWebPreview = platform === 'web' && typeof window !== 'undefined' &&
    localHosts.has(url.hostname) && window.location.hostname === url.hostname
  const allowHttp = localWebPreview || (__DEV__ && platform === 'android')
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    throw new CategoriesApiError('API_NOT_CONFIGURED')
  }
  if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new CategoriesApiError('API_NOT_CONFIGURED')
  }
  return `${url.origin}/api/categories`
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  schema: { safeParse: (input: unknown) => { success: true; data: T } | { success: false } },
  body?: unknown,
): Promise<T> {
  const url = `${getCategoriesApiUrl()}${path}`
  let token: string | null = null
  if (platform === 'android') {
    try {
      token = await readToken()
    } catch {
      throw new CategoriesApiError('STORAGE_ERROR')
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
      throw new CategoriesApiError(categoryErrorResponseSchema.safeParse(data).data?.error ?? 'SERVER_ERROR')
    }
    const parsed = schema.safeParse(data)
    if (!parsed.success) throw new CategoriesApiError('SERVER_ERROR')
    return parsed.data
  } catch (error) {
    if (error instanceof CategoriesApiError) throw error
    throw new CategoriesApiError('NETWORK_ERROR')
  } finally {
    clearTimeout(timeout)
  }
}

export function fetchCategories(): Promise<CategoriesListResponse> {
  return request('', 'GET', categoriesListResponseSchema)
}

export function createCategory(input: CreateCategoryRequest): Promise<Category> {
  return request('', 'POST', categorySchema, input)
}

export function updateCategory(id: string, input: UpdateCategoryRequest): Promise<Category> {
  return request(`/${encodeURIComponent(id)}`, 'PATCH', categorySchema, input)
}

export function deleteCategory(id: string): Promise<DeleteCategoryResponse> {
  return request(`/${encodeURIComponent(id)}`, 'DELETE', deleteCategoryResponseSchema)
}
