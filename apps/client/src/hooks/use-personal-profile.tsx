import type { ThemePreference, UpdateProfileRequest, UserProfile } from '@so-tien/shared/profile'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTheme, type Theme } from '@/hooks/use-appearance'
import { getOverviewIdentity } from '@/lib/overview-header'
import { fetchProfile, patchProfile } from '@/services/profile-api'

type ProfileState =
  | { status: 'loading' | 'error'; profile: null }
  | { status: 'ready'; profile: UserProfile }

type ProfileContextValue = ProfileState & {
  email: string
  identity: ReturnType<typeof getOverviewIdentity>
  saving: boolean
  save: (patch: UpdateProfileRequest) => Promise<UserProfile>
  retry: () => void
}

const ProfileContext = createContext<ProfileContextValue | null>(null)

function fromServerTheme(value: ThemePreference): Theme {
  if (value === 'DARK') return 'dark'
  if (value === 'LIGHT') return 'light'
  return 'system'
}

function toServerTheme(value: Theme): ThemePreference {
  if (value === 'dark') return 'DARK'
  if (value === 'light') return 'LIGHT'
  return 'SYSTEM'
}

export function PersonalProfileProvider({ user, children }: {
  user: { id: string; email: string }
  children: ReactNode
}) {
  const { theme, setTheme } = useTheme()
  const [state, setState] = useState<ProfileState>({ status: 'loading', profile: null })
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const writePending = useRef(false)
  const syncedThemeRef = useRef<Theme | null>(null)
  const themeRef = useRef<Theme>(theme)
  const setThemeRef = useRef(setTheme)
  themeRef.current = theme
  setThemeRef.current = setTheme
  const { id, email } = user

  useEffect(() => {
    let active = true
    syncedThemeRef.current = null
    setState((current) => current.status === 'loading' ? current : { status: 'loading', profile: null })
    fetchProfile().then(
      (profile) => {
        if (!active) return
        const serverTheme = fromServerTheme(profile.themePreference)
        syncedThemeRef.current = serverTheme
        setThemeRef.current(serverTheme)
        setState({ status: 'ready', profile })
      },
      () => {
        if (active) setState({ status: 'error', profile: null })
      },
    )
    return () => { active = false }
  }, [id, attempt])

  function retry() {
    setState({ status: 'loading', profile: null })
    setAttempt((previous) => previous + 1)
  }

  async function save(patch: UpdateProfileRequest): Promise<UserProfile> {
    if (state.status !== 'ready' || writePending.current) throw new Error('Personal profile is busy')

    if (patch.themePreference !== undefined) {
      syncedThemeRef.current = fromServerTheme(patch.themePreference)
    }

    writePending.current = true
    setSaving(true)
    try {
      const updated = await patchProfile(patch)
      setState({ status: 'ready', profile: updated })
      const nextTheme = fromServerTheme(updated.themePreference)
      syncedThemeRef.current = nextTheme
      if (themeRef.current !== nextTheme) {
        setThemeRef.current(nextTheme)
      }
      return updated
    } finally {
      writePending.current = false
      setSaving(false)
    }
  }

  useEffect(() => {
    if (state.status !== 'ready' || syncedThemeRef.current === null || theme === syncedThemeRef.current) {
      return
    }
    syncedThemeRef.current = theme
    void save({ themePreference: toServerTheme(theme) }).catch(() => {})
  }, [state.status, theme])

  const identity = getOverviewIdentity({ name: state.profile?.displayName, email })

  return (
    <ProfileContext.Provider value={{ ...state, email, identity, saving, save, retry }}>
      {children}
    </ProfileContext.Provider>
  )
}

export function usePersonalProfile() {
  const value = useContext(ProfileContext)
  if (!value) throw new Error('Missing personal profile provider')
  return value
}
