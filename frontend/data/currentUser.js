// shared signed-in profile state, added to create a persistent user experience across features
const USER_STORAGE_KEY = 'stretchmaster_current_user'

export function readCurrentUser() {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY)
    if (!raw) return null

    const user = JSON.parse(raw)
    return user && typeof user === 'object' ? user : null
  } catch (error) {
    console.error('Unable to read the signed-in profile.', error)
    return null
  }
}

export function saveCurrentUser(updates) {
  const existing = readCurrentUser() ?? {}
  const nextUser = { ...existing, ...updates }

  try {
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
    return nextUser
  } catch (error) {
    console.error('Unable to save the signed-in profile.', error)
    return null
  }
}

export function getCurrentUserId(user) {
  return user?.id != null
    ? String(user.id)
    : user?.email
      ? user.email.toLowerCase()
      : null
}

export function getUserMobilityLevel(user) {
  const level = Number(user?.mobilityLevel ?? user?.stretchability ?? 1)
  return Number.isInteger(level) ? Math.min(5, Math.max(1, level)) : 1
}

export function getUserStreakDays(user) {
  const days = Number(user?.streakDays ?? 0)
  return Number.isInteger(days) ? Math.max(0, days) : 0
}
// shared signed-in profile state
