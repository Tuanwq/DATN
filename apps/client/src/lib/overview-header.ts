export function getOverviewIdentity(user?: { readonly name?: string; readonly email?: string }) {
  const name = user?.name?.trim()
  const email = user?.email?.trim()
  const initial = (name || email?.split('@', 1)[0] || '').normalize('NFC').match(/\p{L}/u)?.[0]

  return {
    greetingName: name?.split(/\s+/u, 1)[0] || 'bạn',
    accountLabel: name || email,
    avatarInitial: Array.from(initial?.toLocaleUpperCase('vi-VN') ?? 'B')[0],
  }
}

export function getOverviewGreeting(hour: number, name: string) {
  if (hour < 5 || hour >= 22) return `Chào đêm khuya, ${name}! 🌙`
  if (hour < 11) return `Chào buổi sáng, ${name}! 👋`
  if (hour < 13) return `Chào buổi trưa, ${name}! 👋`
  if (hour < 18) return `Chào buổi chiều, ${name}! 👋`
  return `Chào buổi tối, ${name}! 🌙`
}
