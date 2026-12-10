import { isBackendConfigured } from './api'

export const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'
export const SESSION_LOGS_STORAGE_KEY = 'stretchmaster_session_logs_v1'
export const WEEKLY_GOAL_STORAGE_KEY = 'stretchmaster_weekly_goal_v1'
export const PAST_WEEKLY_REPORTS_KEY = 'stretchmaster_past_weekly_reports_v1'

const easternDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function getEasternDateKey(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''
  return easternDateFormatter.format(date)
}

export function getLocalDateKey(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseLocalDateKey(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return null
  const [year, month, day] = dateKey.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day, 0, 0, 0, 0)
}

export function addDaysToDateKey(dateKey, offsetDays) {
  const base = parseLocalDateKey(dateKey)
  if (!base) return ''
  base.setDate(base.getDate() + offsetDays)
  return getLocalDateKey(base)
}

export function formatShortDate(dateKey) {
  const date = parseLocalDateKey(dateKey)
  if (!date) return dateKey || ''
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function formatTimeOfDay(isoString) {
  if (!isoString) return ''
  const ms = Date.parse(isoString)
  if (!Number.isFinite(ms)) return ''
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function readStoredLessons() {
  if (isBackendConfigured()) return {}
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch {
    return {}
  }
}

export function saveStoredLessons(nextResults) {
  if (isBackendConfigured()) return
  try {
    window.localStorage.setItem(LESSON_STORAGE_KEY, JSON.stringify(nextResults))
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function readSessionLogs() {
  if (isBackendConfigured()) return []
  try {
    const raw = window.localStorage.getItem(SESSION_LOGS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item === 'object')
      : []
  } catch {
    return []
  }
}

export function appendSessionLog(sessionLog) {
  if (isBackendConfigured()) return [sessionLog]
  const existing = readSessionLogs()
  const next = [...existing, sessionLog]
  try {
    window.localStorage.setItem(SESSION_LOGS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
  return next
}

export function readWeeklyGoalState() {
  try {
    const raw = window.localStorage.getItem(WEEKLY_GOAL_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (
      parsed &&
      typeof parsed === 'object' &&
      Number.isInteger(parsed.targetLessons) &&
      parsed.targetLessons >= 1 &&
      typeof parsed.weekStartDateKey === 'string' &&
      typeof parsed.weekEndDateKey === 'string'
    ) {
      return parsed
    }
  } catch {
    // Ignore storage read errors
  }
  return null
}

export function createWeeklyGoalState(targetLessons, startDate = new Date()) {
  const cleanTarget = Math.max(1, Math.min(100, Math.round(Number(targetLessons) || 1)))
  const weekStartDateKey = getLocalDateKey(startDate)
  const weekEndDateKey = addDaysToDateKey(weekStartDateKey, 7)
  const goal = {
    id: `week-${Date.now()}`,
    targetLessons: cleanTarget,
    weekStartDateKey,
    weekEndDateKey,
    createdAt: new Date().toISOString(),
  }
  try {
    window.localStorage.setItem(WEEKLY_GOAL_STORAGE_KEY, JSON.stringify(goal))
  } catch {
    // Ignore storage write errors
  }
  return goal
}

export function readPastWeeklyReports() {
  try {
    const raw = window.localStorage.getItem(PAST_WEEKLY_REPORTS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item === 'object')
      : []
  } catch {
    return []
  }
}

export function archiveWeeklyReportAndStartNew(report, nextTargetLessons) {
  if (report) {
    const existing = readPastWeeklyReports()
    const filtered = existing.filter((item) => item.id !== report.id)
    const archived = [
      {
        id: report.id,
        weekStartDateKey: report.weekStartDateKey,
        weekEndDateKey: report.weekEndDateKey,
        targetLessons: report.targetLessons,
        completedLessonsCount: report.completedLessonsCount,
        incompleteLessonsCount: report.incompleteLessonsCount,
        sessionsCount: report.sessionsCount,
        totalActiveHoldMs: report.totalActiveHoldMs,
        goalReached: report.goalReached,
        days: report.days,
        archivedAt: new Date().toISOString(),
      },
      ...filtered,
    ].slice(0, 12)
    try {
      window.localStorage.setItem(PAST_WEEKLY_REPORTS_KEY, JSON.stringify(archived))
    } catch {
      // Ignore storage write errors
    }
  }
  return createWeeklyGoalState(nextTargetLessons)
}

export function countCompletedLessonsToday(sessionLogs, todayKey = getLocalDateKey()) {
  return sessionLogs.reduce((total, session) => {
    const sessionDateKey =
      session.dateKey || (session.completedAt ? getLocalDateKey(session.completedAt) : '')
    if (sessionDateKey !== todayKey) return total
    const lessons = Array.isArray(session.lessons) ? session.lessons : []
    const completedInSession = lessons.filter((l) => l.status === 'complete').length
    return total + completedInSession
  }, 0)
}

export function computeTotalActiveHoldMs(sessionLogs, storedLessons = {}) {
  if (sessionLogs.length > 0) {
    return sessionLogs.reduce((sum, session) => {
      const sessionHold = Number(session.totalActiveHoldMs)
      if (Number.isFinite(sessionHold) && sessionHold > 0) {
        return sum + sessionHold
      }
      const lessons = Array.isArray(session.lessons) ? session.lessons : []
      return (
        sum +
        lessons.reduce((lSum, lesson) => {
          const ms = Number(lesson.totalHoldMs)
          return lSum + (Number.isFinite(ms) && ms > 0 ? ms : 0)
        }, 0)
      )
    }, 0)
  }

  return Object.values(storedLessons).reduce((sum, lesson) => {
    if (!lesson || typeof lesson !== 'object') return sum
    const ms = Number(lesson.totalHoldMs)
    return sum + (Number.isFinite(ms) && ms > 0 ? ms : 0)
  }, 0)
}

export function computeWeeklyReport(goalState, sessionLogs, todayKey = getLocalDateKey()) {
  if (!goalState) return null

  const days = Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToDateKey(goalState.weekStartDateKey, index)
    return {
      dayNumber: index + 1,
      dateKey,
      label: formatShortDate(dateKey),
      sessionsCount: 0,
      completedLessonsCount: 0,
      incompleteLessonsCount: 0,
      activeHoldMs: 0,
      lessons: [],
    }
  })

  const dayMap = new Map(days.map((day) => [day.dateKey, day]))
  let sessionsCount = 0
  let completedLessonsCount = 0
  let incompleteLessonsCount = 0
  let totalActiveHoldMs = 0

  for (const session of sessionLogs) {
    const dateKey =
      session.dateKey || (session.completedAt ? getLocalDateKey(session.completedAt) : '')
    const dayBucket = dayMap.get(dateKey)
    if (!dayBucket) continue

    sessionsCount += 1
    dayBucket.sessionsCount += 1

    const lessons = Array.isArray(session.lessons) ? session.lessons : []
    for (const lesson of lessons) {
      const holdMs = Number(lesson.totalHoldMs)
      const safeHoldMs = Number.isFinite(holdMs) && holdMs > 0 ? holdMs : 0
      totalActiveHoldMs += safeHoldMs
      dayBucket.activeHoldMs += safeHoldMs

      const isComplete = lesson.status === 'complete'
      const normalizedStatus =
        lesson.status === 'complete'
          ? 'complete'
          : lesson.status === 'almost-complete'
            ? 'almost-complete'
            : 'incomplete'
      if (isComplete) {
        completedLessonsCount += 1
        dayBucket.completedLessonsCount += 1
      } else {
        incompleteLessonsCount += 1
        dayBucket.incompleteLessonsCount += 1
      }

      dayBucket.lessons.push({
        title: lesson.title || lesson.id || 'Stretch Lesson',
        status: normalizedStatus,
        durationSeconds: Number(lesson.durationSeconds) || 0,
        totalHoldMs: safeHoldMs,
        completedAt: lesson.completedAt || session.completedAt || '',
      })
    }
  }

  const isWeekEnded = todayKey >= goalState.weekEndDateKey
  const goalReached = completedLessonsCount >= goalState.targetLessons

  return {
    id: goalState.id,
    weekStartDateKey: goalState.weekStartDateKey,
    weekEndDateKey: goalState.weekEndDateKey,
    lastDayDateKey: addDaysToDateKey(goalState.weekStartDateKey, 6),
    targetLessons: goalState.targetLessons,
    sessionsCount,
    completedLessonsCount,
    incompleteLessonsCount,
    totalActiveHoldMs,
    goalReached,
    isWeekEnded,
    days,
  }
}
