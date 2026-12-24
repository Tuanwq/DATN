import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

export type PersonalProfile = {
  displayName: string
  phone: string
}

function profileKey(userId: string) {
  return `so-tien.profile.${userId}`
}

export async function readProfile(userId: string): Promise<PersonalProfile | null> {
  const key = profileKey(userId)
  const saved = await (Platform.OS === 'web' ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key))
  if (saved === null) return null

  const profile: Partial<PersonalProfile> | null = JSON.parse(saved)
  if (typeof profile?.displayName !== 'string' || typeof profile.phone !== 'string') {
    throw new Error('Invalid personal profile')
  }

  return { displayName: profile.displayName, phone: profile.phone }
}

export async function writeProfile(userId: string, profile: PersonalProfile | null): Promise<void> {
  const key = profileKey(userId)
  if (Platform.OS === 'web') {
    await (profile === null ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, JSON.stringify(profile)))
  } else {
    await (profile === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, JSON.stringify(profile)))
  }
}
