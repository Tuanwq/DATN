import {
  profileErrorResponseSchema,
  userProfileSchema,
  type ProfileErrorCode,
  type UpdateProfileRequest,
  type UserProfile,
} from '@so-tien/shared/profile'
import { Platform } from 'react-native'
import { readToken } from '@/services/session-storage'

const platform = Platform.OS === 'web' ? 'web' : 'android'
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export class ProfileApiError extends Error {
  constructor(readonly code: ProfileErrorCode | 'NETWORK_ERROR' | 'API_NOT_CONFIGURED' | 'STORAGE_ERROR') {
    super(code)
  }
}

function getProfileApiUrl() {
  const configured = platform === 'web'
    ? process.env.EXPO_PUBLIC_WEB_API_URL
    : process.env.EXPO_PUBLIC_ANDROID_API_URL
  if (!configured && platform === 'web') return '/api/profile'
  let url: URL
  try {
    url = new URL(configured ?? '')
  } catch {
    throw new ProfileApiError('API_NOT_CONFIGURED')
  }
  const localWebPreview = platform === 'web' && typeof window !== 'undefined' &&
    localHosts.has(url.hostname) && window.location.hostname === url.hostname
  const allowHttp = localWebPreview || (__DEV__ && platform === 'android')
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:')) {
    throw new ProfileApiError('API_NOT_CONFIGURED')
  }
  if (url.pathname !== '/' || url.username || url.password || url.search || url.hash) {
    throw new ProfileApiError('API_NOT_CONFIGURED')
  }
  return `${url.origin}/api/profile`
}

async function request(method: 'GET' | 'PATCH', body?: UpdateProfileRequest): Promise<UserProfile> {
  const url = getProfileApiUrl()
  let token: string | null = null
  if (platform === 'android') {
    try {
      token = await readToken()
    } catch {
      throw new ProfileApiError('STORAGE_ERROR')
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
      throw new ProfileApiError(profileErrorResponseSchema.safeParse(data).data?.error ?? 'SERVER_ERROR')
    }
    const parsed = userProfileSchema.safeParse(data)
    if (!parsed.success) throw new ProfileApiError('SERVER_ERROR')
    return parsed.data
  } catch (error) {
    if (error instanceof ProfileApiError) throw error
    throw new ProfileApiError('NETWORK_ERROR')
  } finally {
    clearTimeout(timeout)
  }
}

export function fetchProfile(): Promise<UserProfile> {
  return request('GET')
}

export function patchProfile(input: UpdateProfileRequest): Promise<UserProfile> {
  return request('PATCH', input)
}
