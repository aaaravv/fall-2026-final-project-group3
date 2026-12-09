import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createUsernamePool } from '../data/userGenerator'
// bind profile fields to account shared with clubs and leaderboards
import { readCurrentUser, saveCurrentUser } from '../data/currentUser'
import { apiRequest, clearSessionToken, isBackendConfigured } from '../data/api'
import {
  addDaysToDateKey,
  archiveWeeklyReportAndStartNew,
  computeTotalActiveHoldMs,
  computeWeeklyReport,
  countCompletedLessonsToday,
  createWeeklyGoalState,
  formatShortDate,
  formatTimeOfDay,
  readPastWeeklyReports,
  readSessionLogs,
  readStoredLessons,
  readWeeklyGoalState,
} from '../data/lessonTracking'
import './ProfilePage.css'
import ProfileLessonProgress from './ProfileLessonProgress'

const USER_STORAGE_KEY = 'stretchmaster_current_user'

function formatHoldSeconds(ms = 0) {
  const safeMs = Number(ms)
  return `${((Number.isFinite(safeMs) && safeMs > 0 ? safeMs : 0) / 1000).toFixed(1)}s`
}

function readSignedInUser() {
  const currentUser = readCurrentUser()
  if (currentUser) {
    return {
      ...currentUser,
      name:
        currentUser.name ||
        currentUser.fullName ||
        currentUser.displayName ||
        currentUser.firstName ||
        currentUser.email ||
        'Member',
    }
  }
  return { name: 'Member', email: '' }
}

function getInitials(name = '') {
  const parts = name
    .replace(/@.*/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'SM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

// Keep avatar IDs stable so existing saved selections continue to work.
// note to devs: if adding a picture to your selection, you need to change avatarImages.js also, pls
const avatarOptions = [
  // Dylan's collection
  { id: 'fox', label: 'Car', image: '/avatars/dylan/car.jpg' },
  { id: 'panda', label: 'Mountains', image: '/avatars/dylan/mountains.jpg' },
  { id: 'tiger', label: 'Stocks', image: '/avatars/dylan/stocks.jpg' },
  { id: 'bear', label: 'Wolf', image: '/avatars/dylan/wolf.jpg' },

  // Raina's collection
  { id: 'koala', label: 'Grass', image: '/avatars/raina/grass.png' },
  { id: 'frog', label: 'Wildflowers', image: '/avatars/raina/wildflowers.png' },
  { id: 'rabbit', label: 'Hay', image: '/avatars/raina/hay.png' },
  { id: 'penguin', label: 'Horse', image: '/avatars/raina/horse.png' },

  // Aarav's collection
  { id: 'owl', label: 'Owl', emoji: '🦉' },
  { id: 'lion', label: 'Lion', emoji: '🦁' },
  { id: 'dog', label: 'Dog', emoji: '🐶' },
  { id: 'cat', label: 'Cat', emoji: '🐱' },

  // Hunter's collection
  { id: 'black', label: 'Black', image: '/avatars/hunter/black.jpg' },
  { id: 'grass', label: 'Grass', image: '/avatars/hunter/grass.jpg' },
  { id: 'ilia', label: 'Ilia', image: '/avatars/hunter/ilia.jpg' },
  { id: 'IMG_3741', label: 'IMG_3741', image: '/avatars/hunter/IMG_3741.jpg' },
]

const developerCollections = [
  { name: 'Dylan', avatars: avatarOptions.slice(0, 4) },
  { name: 'Raina', avatars: avatarOptions.slice(4, 8) },
  { name: 'Aarav', avatars: avatarOptions.slice(8, 12) },
  { name: 'Hunter', avatars: avatarOptions.slice(12, 16) },
]

function ProfileDialog({ children, titleId, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="profile-card profile-modal"
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
    >
      <div className="profile-modal-content">{children}</div>
    </dialog>
  )
}

// > Profile page component
function ProfilePage() {
  // use signed-up profile's name and live leaderboard metrics
  const [user, setUser] = useState(readSignedInUser)
  // Navigation hook for programmatic routing
  const navigate = useNavigate()

    async function handleLogout() {
      try {
        if (isBackendConfigured()) {
          await apiRequest('/api/auth/logout', { method: 'POST' })
        }
      } catch {
        // Clear local session state even if the network call fails
      } finally {
        clearSessionToken()
        window.localStorage.removeItem(USER_STORAGE_KEY)
        setUser({ name: 'Member', email: '' })
        setUsername('')
        setAvatarId('')
        navigate('/')
      }
    }

  const [username, setUsername] = useState(
    () => readCurrentUser()?.firstName || '',
  )
  const [usernamePool, setUsernamePool] = useState(createUsernamePool)
  const [usernameIndex, setUsernameIndex] = useState(0)
  const suggestedUsername = usernamePool[usernameIndex]
  const [draftAvatarId, setDraftAvatarId] = useState('')
  const [avatarId, setAvatarId] = useState(
    () => readCurrentUser()?.avatarId || '',
  )
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [usernameConfirmOpen, setUsernameConfirmOpen] = useState(false)

  const [usernameEditing, setUsernameEditing] = useState(false)

  function regenerateUsername() {
    if (usernameIndex + 1 < usernamePool.length) {
      setUsernameIndex(usernameIndex + 1)
    } else {
      const nextPool = createUsernamePool()
      if (nextPool[0] === suggestedUsername) {
        ;[nextPool[0], nextPool[1]] = [nextPool[1], nextPool[0]]
      }
      setUsernamePool(nextPool)
      setUsernameIndex(0)
    }
  }

  function confirmUsername() {
    if (username) return
    setUsernameConfirmOpen(false)
    setUsernameEditing(false)
    setUsername(suggestedUsername)
    const updatedUser = saveCurrentUser({
      name: suggestedUsername,
      firstName: suggestedUsername,
      displayName: suggestedUsername,
    })
    if (updatedUser) setUser(updatedUser)
    if (isBackendConfigured()) {
      void apiRequest('/api/profile', {
        method: 'PATCH',
        body: { firstName: suggestedUsername },
      }).catch((error) => {
        console.error('Unable to sync username to backend.', error)
      })
    }
    openAvatarPicker()
  }

  function openAvatarPicker() {
    setDraftAvatarId(avatarId)
    setAvatarPickerOpen(true)
  }

  function chooseAvatar(id) {
    const avatar = avatarOptions.find((option) => option.id === id)
    if (!avatar) return
    setAvatarId(id)
    // share selected profile image with club leaderboard entries
    const updatedUser = saveCurrentUser({
      avatarId: id,
      profilePicture: avatar.image ?? '',
    })
    if (updatedUser) setUser(updatedUser)
    if (isBackendConfigured()) {
      void apiRequest('/api/profile', {
        method: 'PATCH',
        body: { avatarId: id },
      }).catch((error) => {
        console.error('Unable to sync avatar to backend.', error)
      })
    }
    // share selected profile image with club leaderboard entries
    setAvatarPickerOpen(false)
  }

  const [storedLessons, setStoredLessons] = useState(readStoredLessons)
  const [sessionLogs, setSessionLogs] = useState(readSessionLogs)
  const [weeklyGoalState, setWeeklyGoalState] = useState(readWeeklyGoalState)
  const [pastWeeklyReports, setPastWeeklyReports] = useState(readPastWeeklyReports)
  const [goalInput, setGoalInput] = useState('5')

  useEffect(() => {
    function syncFromStorage() {
      setStoredLessons(readStoredLessons())
      setSessionLogs(readSessionLogs())
      setWeeklyGoalState(readWeeklyGoalState())
      setPastWeeklyReports(readPastWeeklyReports())
      setUser(readSignedInUser())
    }

    window.addEventListener('storage', syncFromStorage)
    return () => window.removeEventListener('storage', syncFromStorage)
  }, [])

  useEffect(() => {
    if (!isBackendConfigured()) return undefined
    let isCancelled = false

    async function loadProfileFromBackend() {
      try {
        const [meData, sessionsData, progressData] = await Promise.all([
          apiRequest('/api/auth/me').catch(() => null),
          apiRequest('/api/sessions').catch(() => null),
          apiRequest('/api/lessons/progress').catch(() => null),
        ])
        if (isCancelled) return

        if (meData?.user) {
          const remoteUser = meData.user
          const matchedAvatar = avatarOptions.find((opt) => opt.id === remoteUser.avatarId)
          if (remoteUser.firstName) {
            setUsername(remoteUser.firstName)
          }
          if (remoteUser.avatarId) {
            setAvatarId(remoteUser.avatarId)
          }
          const synced = saveCurrentUser({
            id: remoteUser.id,
            email: remoteUser.email,
            firstName: remoteUser.firstName ?? undefined,
            name: remoteUser.firstName ?? remoteUser.email,
            avatarId: remoteUser.avatarId ?? undefined,
            ...(matchedAvatar?.image ? { profilePicture: matchedAvatar.image } : {}),
            totalMinutes: remoteUser.totalMinutes,
            streakDays: remoteUser.streakDays,
            lastActiveDate: remoteUser.lastActiveDate,
          })
          if (synced) setUser(synced)
        }

        if (Array.isArray(sessionsData?.sessions) && sessionsData.sessions.length > 0) {
          setSessionLogs((prev) => {
            const existingStartTimes = new Set(prev.map((log) => log.startedAt))
            const remoteLogs = sessionsData.sessions
              .filter((s) => !existingStartTimes.has(s.startedAt))
              .map((s) => {
                const endedAt = s.endedAt || s.startedAt
                const totalActiveHoldMs = (s.lessons || []).reduce(
                  (sum, l) => sum + (Number(l.holdSeconds) || 0) * 1000,
                  0
                )
                return {
                  id: `db-session-${s.id}`,
                  title: s.title,
                  startedAt: s.startedAt,
                  completedAt: endedAt,
                  dateKey: String(endedAt).slice(0, 10),
                  totalActiveHoldMs,
                  lessons: (s.lessons || []).map((l) => ({
                    id: l.lessonId,
                    title: l.lessonId.replace(/[-_]/g, ' '),
                    totalHoldMs: (Number(l.holdSeconds) || 0) * 1000,
                    status: l.completed ? 'complete' : 'incomplete',
                    completedAt: endedAt,
                  })),
                }
              })
            return remoteLogs.length > 0 ? [...prev, ...remoteLogs] : prev
          })
        }

        if (Array.isArray(progressData?.completions) && progressData.completions.length > 0) {
          setStoredLessons((prev) => {
            const next = { ...prev }
            for (const c of progressData.completions) {
              if (!next[c.lessonId]) {
                next[c.lessonId] = {
                  id: c.lessonId,
                  totalHoldMs: (Number(c.holdSeconds) || 0) * 1000,
                  status: 'complete',
                  completedAt: c.completedAt,
                }
              }
            }
            return next
          })
        }
      } catch (error) {
        console.error('Unable to load profile data from backend.', error)
      }
    }

    void loadProfileFromBackend()
    return () => {
      isCancelled = true
    }
  }, [])

  const recordedLessons = Object.entries(storedLessons)
    .filter(([, result]) => result && typeof result === 'object')
    .map(([id, result]) => ({ ...result, id: result.id || id }))

  const completedLessonsToday = countCompletedLessonsToday(sessionLogs)
  const totalActiveHoldMs = computeTotalActiveHoldMs(sessionLogs, storedLessons)
  const totalActiveHoldSeconds = (totalActiveHoldMs / 1000).toFixed(1)

  const weeklyReport = computeWeeklyReport(weeklyGoalState, sessionLogs)

  const weeklyGoalPct = weeklyReport
    ? Math.min(
        100,
        Math.round(
          (Math.min(weeklyReport.completedLessonsCount, weeklyReport.targetLessons) /
            weeklyReport.targetLessons) *
            100
        )
      )
    : 0

  function handleStartWeeklyGoal(event) {
    event.preventDefault()
    const target = Math.max(1, Math.min(100, Math.round(Number(goalInput) || 1)))
    const nextGoal = weeklyReport?.isWeekEnded
      ? archiveWeeklyReportAndStartNew(weeklyReport, target)
      : createWeeklyGoalState(target)
    setWeeklyGoalState(nextGoal)
    setPastWeeklyReports(readPastWeeklyReports())
  }

  const selectedAvatar = avatarOptions.find((avatar) => avatar.id === avatarId)

  return (
    <main className="profile-page">
      {/* Back Arrow to Home */}
      <Link
        to="/home"
        className="home-nav-arrow left-arrow"
        aria-label="Go to Home"
        title="Home"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>

      {/* Right Arrow to Clubs */}
      <Link
        to="/clubs"
        className="home-nav-arrow right-arrow"
        aria-label="Go to Clubs"
        title="Clubs"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>

      <header className="profile-heading">
        <p className="profile-brand">StretchMaster</p>
        <h1>My profile</h1>
        <p>Keep track of your stretch lessons, hold time, and weekly progress.</p>
      </header>

      {usernameConfirmOpen && !username && (
        <ProfileDialog titleId="username-confirm-title" onClose={() => setUsernameConfirmOpen(false)}>
          <h2 id="username-confirm-title">Keep this username?</h2>
          <p>You are about to confirm <strong>{suggestedUsername}</strong>. You cannot change it later.</p>
          <div className="username-actions profile-avatar-actions">
            <button type="button" className="username-regenerate" onClick={() => setUsernameConfirmOpen(false)}>Go back</button>
            <button type="button" className="username-confirm" onClick={confirmUsername}>Confirm username</button>
          </div>
        </ProfileDialog>
      )}

      <section className="profile-card profile-identity" aria-label="Profile">
        <div className="profile-avatar-container">
          <div className="profile-avatar" aria-label={selectedAvatar?.label || 'Default avatar'}>
            {selectedAvatar?.image ? (
              <img src={selectedAvatar.image} alt={selectedAvatar.label} />
            ) : selectedAvatar ? (
              <span aria-hidden="true">{selectedAvatar.emoji}</span>
            ) : (
              <span aria-hidden="true">{getInitials(username || suggestedUsername || (user.name !== 'Member' ? user.name : ''))}</span>
            )}
          </div>
          <button
            type="button"
            className="profile-avatar-edit"
            aria-label="Edit profile picture"
            aria-expanded={avatarPickerOpen}
            aria-controls="profile-avatar-picker"
            onClick={() => avatarPickerOpen ? setAvatarPickerOpen(false) : openAvatarPicker()}
          >
            ✎
          </button>
        </div>

        <div className="profile-identity-details">
          {!username && usernameEditing ? (
            <div className="inline-username-shuffler" aria-live="polite">
              <div className="inline-username-box">
                <strong key={suggestedUsername} className="username-animated">
                  {suggestedUsername}
                </strong>
                <div className="username-actions inline-username-actions">
                  <button
                    type="button"
                    className="username-regenerate"
                    onClick={regenerateUsername}
                  >
                    Shuffle
                  </button>
                  <button
                    type="button"
                    className="username-confirm"
                    onClick={() => setUsernameConfirmOpen(true)}
                  >
                    Confirm changes
                  </button>
                  <button
                    type="button"
                    className="username-cancel"
                    onClick={() => setUsernameEditing(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <p className="profile-storage-note">
                Shuffle as many times as you want. Once you confirm changes, you can never edit your username again.
              </p>
            </div>
          ) : (
            <>
              <div className="profile-name-row">
                <h2>{username || suggestedUsername}</h2>
                {!username && (
                  <button
                    type="button"
                    className="profile-username-edit"
                    aria-label="Edit username"
                    title="Choose and shuffle your username"
                    onClick={() => setUsernameEditing(true)}
                  >
                    ✎
                  </button>
                )}
              </div>
              <p>
                {user.email
                  ? user.email
                  : 'Your stretching progress, all in one place.'}
              </p>
              {username ? (
                <span className="profile-member-label">StretchMaster member · Username confirmed</span>
              ) : (
                <span className="profile-member-label">Tap the pencil to shuffle &amp; confirm your username</span>
              )}
            </>
          )}

          {!avatarId && (
            <button
              type="button"
              className="profile-avatar-prompt"
              onClick={openAvatarPicker}
            >
              Choose your profile picture
            </button>
          )}
        </div>

        <button
          type="button"
          className="profile-logout-btn"
          onClick={handleLogout}
        >
          Log out
        </button>
      </section>

      {avatarPickerOpen && (
        <ProfileDialog titleId="profile-avatar-picker-title" onClose={() => setAvatarPickerOpen(false)}>
          <div id="profile-avatar-picker">
            <div className="profile-avatar-picker-heading">
              <div>
                <h2 id="profile-avatar-picker-title">Choose your avatar</h2>
                <p>Explore our developer collections. You can change your profile picture anytime.</p>
              </div>
              <button
                type="button"
                className="profile-avatar-close"
                onClick={() => setAvatarPickerOpen(false)}
                aria-label="Close profile picture picker"
              >
                ×
              </button>
            </div>
            <div className="profile-developer-grid">
              {developerCollections.map((developer) => (
                <section className="profile-developer-collection" key={developer.name}>
                  <h3>{developer.name}&apos;s picks</h3>
                  <div className="profile-avatar-grid">
                    {developer.avatars.map((avatar) => (
                      <button
                        type="button"
                        key={avatar.id}
                        className={`profile-avatar-option ${avatar.id === draftAvatarId ? 'is-selected' : ''}`}
                        onClick={() => setDraftAvatarId(avatar.id)}
                        aria-label={`Choose ${avatar.label} avatar`}
                        aria-pressed={avatar.id === draftAvatarId}
                      >
                        {avatar.image ? <img src={avatar.image} alt="" /> : <span aria-hidden="true">{avatar.emoji}</span>}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <div className="username-actions profile-avatar-actions">
              <button type="button" className="username-regenerate" onClick={() => setAvatarPickerOpen(false)}>Cancel</button>
              <button type="button" className="username-confirm" disabled={!draftAvatarId} onClick={() => chooseAvatar(draftAvatarId)}>Save avatar</button>
            </div>
          </div>
        </ProfileDialog>
      )}

      <section className="profile-stats" aria-label="Activity summary">
        <div className="profile-card profile-stat">
          <span>Lessons completed</span>
          <strong>{completedLessonsToday}</strong>
          <p>Completed today across your sessions</p>
        </div>

        <div className="profile-card profile-stat">
          <span>Active hold time</span>
          <strong>{totalActiveHoldSeconds}s</strong>
          <p>Total tracked hold time across sessions</p>
        </div>
      </section>

      <section className="profile-card profile-weekly-card" aria-labelledby="weekly-progress-title">
        {!weeklyGoalState ? (
          <div className="profile-weekly-setup">
            <h2 id="weekly-progress-title">Set your weekly lesson goal</h2>
            <p>
              Choose how many lessons you want to complete over the next 7 days. At the end of the week, you&apos;ll get a full 7-day report.
            </p>
            <form className="profile-weekly-form" onSubmit={handleStartWeeklyGoal}>
              <label>
                Lessons to complete this week
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={goalInput}
                  onChange={(event) => setGoalInput(event.target.value)}
                  required
                />
              </label>
              <button type="submit">Start 7-day goal</button>
            </form>
          </div>
        ) : weeklyReport?.isWeekEnded ? (
          <div className="profile-weekly-report">
            <div className="profile-weekly-report-header">
              <div>
                <span
                  className={`profile-badge ${
                    weeklyReport.goalReached ? 'profile-badge-complete' : ''
                  }`}
                >
                  {weeklyReport.goalReached ? 'Goal reached' : 'Week complete — goal not reached'}
                </span>
                <h2 id="weekly-progress-title">End-of-week report</h2>
                <p>
                  {formatShortDate(weeklyReport.weekStartDateKey)} –{' '}
                  {formatShortDate(weeklyReport.lastDayDateKey)}
                </p>
              </div>
            </div>

            <div className="profile-report-summary-grid">
              <div className="profile-report-metric">
                <span>Goal outcome</span>
                <strong>
                  {weeklyReport.completedLessonsCount} / {weeklyReport.targetLessons} lessons
                </strong>
                <small>
                  {weeklyReport.incompleteLessonsCount} incomplete
                </small>
              </div>
              <div className="profile-report-metric">
                <span>Sessions taken</span>
                <strong>{weeklyReport.sessionsCount}</strong>
                <small>Total workout sessions</small>
              </div>
              <div className="profile-report-metric">
                <span>Active hold time</span>
                <strong>{formatHoldSeconds(weeklyReport.totalActiveHoldMs)}</strong>
                <small>Tracked across the week</small>
              </div>
            </div>

            <div className="profile-week-table-wrap">
              <table className="profile-week-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Sessions</th>
                    <th>Completed / Incomplete</th>
                    <th>Active hold</th>
                    <th>Lessons &amp; times</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyReport.days.map((day) => (
                    <tr key={day.dateKey}>
                      <td>
                        <strong>Day {day.dayNumber}</strong>
                        <span className="profile-table-sub">{day.label}</span>
                      </td>
                      <td>{day.sessionsCount}</td>
                      <td>
                        {day.completedLessonsCount} complete · {day.incompleteLessonsCount} incomplete
                      </td>
                      <td>{formatHoldSeconds(day.activeHoldMs)}</td>
                      <td>
                        {day.lessons.length === 0 ? (
                          <span className="profile-table-empty">No lessons</span>
                        ) : (
                          <ul className="profile-table-lessons">
                            {day.lessons.map((item, idx) => (
                              <li key={`${day.dateKey}-${idx}`}>
                                <span
                                  className={`profile-mini-status ${
                                    item.status === 'complete' ? 'is-complete' : 'is-incomplete'
                                  }`}
                                >
                                  {item.status}
                                </span>{' '}
                                {item.title}
                                {item.completedAt ? ` (${formatTimeOfDay(item.completedAt)})` : ''}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form className="profile-weekly-form profile-weekly-form--next" onSubmit={handleStartWeeklyGoal}>
              <label>
                Set goal for new week
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={goalInput}
                  onChange={(event) => setGoalInput(event.target.value)}
                  required
                />
              </label>
              <button type="submit">Start new weekly goal</button>
            </form>
          </div>
        ) : (
          <div>
            <div className="profile-goal-overview">
              <div
                className="profile-goal-ring"
                style={{ '--goal-progress': `${weeklyGoalPct}%` }}
                aria-hidden="true"
              >
                <span>{weeklyGoalPct}%</span>
              </div>

              <div className="profile-goal-content">
                <h2 id="weekly-progress-title">Weekly lesson goal</h2>
                <p>
                  {weeklyReport.completedLessonsCount} of {weeklyReport.targetLessons}{' '}
                  {weeklyReport.targetLessons === 1 ? 'lesson' : 'lessons'} completed (
                  {formatShortDate(weeklyReport.weekStartDateKey)} –{' '}
                  {formatShortDate(weeklyReport.lastDayDateKey)})
                </p>

                <progress
                  className="profile-progress"
                  value={weeklyGoalPct}
                  max="100"
                  aria-label="Weekly lesson goal completion"
                />

                <p className="profile-goal-message" aria-live="polite">
                  {weeklyReport.goalReached
                    ? `Weekly goal reached in ${weeklyReport.sessionsCount} ${
                        weeklyReport.sessionsCount === 1 ? 'session' : 'sessions'
                      } (${formatHoldSeconds(weeklyReport.totalActiveHoldMs)} active hold)!`
                    : `${Math.max(
                        0,
                        weeklyReport.targetLessons - weeklyReport.completedLessonsCount
                      )} more to reach your goal • ${weeklyReport.sessionsCount} ${
                        weeklyReport.sessionsCount === 1 ? 'session' : 'sessions'
                      } • ${formatHoldSeconds(weeklyReport.totalActiveHoldMs)} active hold`}
                </p>
              </div>
            </div>

            <div className="profile-week-table-wrap">
              <table className="profile-week-table">
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Sessions</th>
                    <th>Completed / Incomplete</th>
                    <th>Active hold</th>
                    <th>Lessons &amp; times</th>
                  </tr>
                </thead>
                <tbody>
                  {weeklyReport.days.map((day) => (
                    <tr key={day.dateKey}>
                      <td>
                        <strong>Day {day.dayNumber}</strong>
                        <span className="profile-table-sub">{day.label}</span>
                      </td>
                      <td>{day.sessionsCount}</td>
                      <td>
                        {day.completedLessonsCount} complete · {day.incompleteLessonsCount} incomplete
                      </td>
                      <td>{formatHoldSeconds(day.activeHoldMs)}</td>
                      <td>
                        {day.lessons.length === 0 ? (
                          <span className="profile-table-empty">No lessons</span>
                        ) : (
                          <ul className="profile-table-lessons">
                            {day.lessons.map((item, idx) => (
                              <li key={`${day.dateKey}-${idx}`}>
                                <span
                                  className={`profile-mini-status ${
                                    item.status === 'complete' ? 'is-complete' : 'is-incomplete'
                                  }`}
                                >
                                  {item.status}
                                </span>{' '}
                                {item.title}
                                {item.completedAt ? ` (${formatTimeOfDay(item.completedAt)})` : ''}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {pastWeeklyReports.length > 0 && (
        <section className="profile-card profile-past-reports" aria-label="Past weekly reports">
          <h2>Past weekly reports</h2>
          <div className="profile-past-report-list">
            {pastWeeklyReports.map((report) => (
              <details key={report.id} className="profile-exercises">
                <summary>
                  {formatShortDate(report.weekStartDateKey)} –{' '}
                  {formatShortDate(addDaysToDateKey(report.weekEndDateKey, -1))} ·{' '}
                  {report.completedLessonsCount}/{report.targetLessons} lessons ·{' '}
                  {report.sessionsCount} sessions ·{' '}
                  {formatHoldSeconds(report.totalActiveHoldMs)} hold ·{' '}
                  {report.goalReached ? 'Goal reached' : 'Not reached'}
                </summary>
                <div className="profile-week-table-wrap">
                  <table className="profile-week-table">
                    <thead>
                      <tr>
                        <th>Day</th>
                        <th>Sessions</th>
                        <th>Completed / Incomplete</th>
                        <th>Active hold</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report.days || []).map((day) => (
                        <tr key={day.dateKey}>
                          <td>
                            <strong>Day {day.dayNumber}</strong> ({day.label})
                          </td>
                          <td>{day.sessionsCount}</td>
                          <td>
                            {day.completedLessonsCount} complete · {day.incompleteLessonsCount} incomplete
                          </td>
                          <td>{formatHoldSeconds(day.activeHoldMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      <ProfileLessonProgress lessons={recordedLessons} />
    </main>
  )
}

export default ProfilePage