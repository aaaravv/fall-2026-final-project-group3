import { useMemo, useState } from 'react'
import { STRETCH_LESSONS } from '../data/stretchLessons'
// < Read and update the same account profile used by club memberships
import {
  getUserMobilityLevel,
  getUserStreakDays,
  readCurrentUser,
  saveCurrentUser,
} from '../data/currentUser'
// > Read and update the same account profile used by club memberships
import './ProfilePage.css'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'

function readStoredLessons() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function getInitials(name = 'Member') {
  const parts = name
    .replace(/@.*/, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'SM'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatSeconds(ms = 0) {
  return `${(ms / 1000).toFixed(1)}s`
}

function ProfilePage() {
  const [filter, setFilter] = useState('all')
  const [storedLessons] = useState(readStoredLessons)
  // < Bind profile fields and ranking controls to the saved account
  const [user, setUser] = useState(() => readCurrentUser() ?? {})
  const [mobilityLevel, setMobilityLevel] = useState(() =>
    String(getUserMobilityLevel(readCurrentUser())),
  )
  const [streakDays, setStreakDays] = useState(() =>
    String(getUserStreakDays(readCurrentUser())),
  )
  const [profileNotice, setProfileNotice] = useState('')
  // > Bind profile fields and ranking controls to the saved account

  // < Save leaderboard metrics on the same profile used by club memberships
  function saveLeaderboardMetrics(event) {
    event.preventDefault()
    const updatedUser = saveCurrentUser({
      mobilityLevel: Number(mobilityLevel),
      stretchability: Number(mobilityLevel),
      streakDays: Number(streakDays),
    })
    if (!updatedUser) {
      setProfileNotice('Your profile could not be saved in this browser.')
      return
    }

    setUser(updatedUser)
    setProfileNotice('Mobility and streak saved. Your club ranks are up to date.')
  }
  // > Save leaderboard metrics on the same profile used by club memberships

  // < Use saved signup identity in the visible profile
  const userName =
    user.name || user.firstName || user.fullName || user.displayName || user.email || 'Member'
  const userEmail = user.email || ''
  // > Use saved signup identity in the visible profile

  const programs = []

  const lessonEntries = useMemo(() => {
    return STRETCH_LESSONS.filter((lesson) => storedLessons[lesson.id]).map(
      (lesson) => ({
        ...lesson,
        ...storedLessons[lesson.id],
      }),
    )
  }, [storedLessons])

  const completedLessonCount = lessonEntries.length

  const weeklySessions =
    programs.reduce((total, program) => total + program.sessionsThisWeek, 0) +
    completedLessonCount

  const weeklyTarget = programs.reduce(
    (total, program) => total + program.weeklyTarget,
    0,
  )

  const totalSessions =
    programs.reduce((total, program) => total + program.totalSessions, 0) +
    completedLessonCount

  const weeklyProgress =
    weeklyTarget > 0
      ? Math.min(Math.round((weeklySessions / weeklyTarget) * 100), 100)
      : 0

  const filteredPrograms = programs.filter((program) => {
    const goalMet = program.sessionsThisWeek >= program.weeklyTarget

    if (filter === 'in-progress') return !goalMet
    if (filter === 'goal-met') return goalMet
    return true
  })

  return (
    <main className="profile-page">
      <header className="profile-heading">
        <p className="profile-brand">StretchMaster</p>
        <h1>My profile</h1>
        <p>Keep track of your lessons, programs, and weekly progress.</p>
      </header>

      {/* // < Render the signed-up account on its profile page */}
      <section className="profile-card profile-identity" aria-label="Profile">
        <div className="profile-avatar" aria-hidden="true">
          {getInitials(userName)}
        </div>

        <div>
          <h2>{userName}</h2>
          <p>
            {userEmail
              ? userEmail
              : 'Your stretching progress, all in one place.'}
          </p>
        </div>
      </section>
      {/* // > Render the signed-up account on its profile page */}

      {/* // < Edit the metrics used for club ranking */}
      <section className="profile-card" aria-labelledby="leaderboard-metrics-title">
        <div className="profile-section-heading">
          <div>
            <h2 id="leaderboard-metrics-title">Club ranking metrics</h2>
            <p>These values appear on your profile and update your club rankings.</p>
          </div>
        </div>
        <form onSubmit={saveLeaderboardMetrics}>
          <label>
            Mobility level
            <select
              value={mobilityLevel}
              onChange={(event) => setMobilityLevel(event.target.value)}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>{level} of 5</option>
              ))}
            </select>
          </label>
          <label>
            Stretch streak (days)
            <input
              type="number"
              min="0"
              step="1"
              value={streakDays}
              onChange={(event) => setStreakDays(event.target.value)}
            />
          </label>
          <button type="submit">Save ranking metrics</button>
          {profileNotice && <p role="status">{profileNotice}</p>}
        </form>
      </section>
      {/* // > Edit the metrics used for club ranking */}

      <section className="profile-stats" aria-label="Activity summary">
        <div className="profile-card profile-stat">
          <span>Total sessions</span>
          <strong>{totalSessions}</strong>
          <p>Completed across your lessons & programs</p>
        </div>

        <div className="profile-card profile-stat">
          <span>This week</span>
          <strong>{weeklySessions}</strong>
          <p>Sessions completed this week</p>
        </div>

        <div className="profile-card profile-stat">
          <span>Stretch lessons</span>
          <strong>{completedLessonCount}</strong>
          <p>
            Of {STRETCH_LESSONS.length} tracked stretches completed
          </p>
        </div>
      </section>

      <section className="profile-card" aria-label="Tracked stretch lessons">
        <div className="profile-section-heading">
          <div>
            <h2>Stretch lessons</h2>
            <p>
              {completedLessonCount} of {STRETCH_LESSONS.length} lessons completed
            </p>
          </div>
        </div>

        {lessonEntries.length === 0 ? (
          <p className="profile-progress-note">
            No completed stretch lessons yet. Finish a lesson on Home to see
            your stats here.
          </p>
        ) : (
          <div className="profile-program-grid">
            {lessonEntries.map((item) => (
              <article className="profile-card" key={item.id}>
                <span className="profile-badge profile-badge-complete">
                  {item.completionPct}% score
                </span>

                <h3 className="profile-program-name">{item.title}</h3>
                <p>
                  Closest: <strong>{item.peakProximity}%</strong> • Held:{' '}
                  <strong>{formatSeconds(item.onTargetHoldMs)}</strong> /{' '}
                  {formatSeconds(item.totalHoldMs)} total (target{' '}
                  {item.targetHoldSeconds}s)
                </p>

                <progress
                  className="profile-progress"
                  value={item.completionPct}
                  max="100"
                  aria-label={`${item.title} completion`}
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="profile-card" aria-labelledby="weekly-progress-title">
        <div className="profile-section-heading">
          <div>
            <h2 id="weekly-progress-title">Weekly goal</h2>
            <p>
              {weeklyTarget > 0
                ? `${weeklySessions} of ${weeklyTarget} planned sessions completed`
                : `${completedLessonCount} stretch ${
                    completedLessonCount === 1 ? 'lesson' : 'lessons'
                  } recorded so far`}
            </p>
          </div>

          {weeklyTarget > 0 && (
            <span className="profile-percentage">{weeklyProgress}%</span>
          )}
        </div>

        <progress
          className="profile-progress"
          value={weeklyProgress}
          max="100"
          aria-label="Weekly session goal completion"
        />

        <p className="profile-progress-note">
          Progress reflects completed sessions toward your weekly goal.
        </p>
      </section>

      <section aria-labelledby="my-programs-title">
        <div className="profile-programs-heading">
          <h2 id="my-programs-title">My programs</h2>

          <label className="profile-filter">
            Show
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All programs</option>
              <option value="in-progress">Goal in progress</option>
              <option value="goal-met">Weekly goal met</option>
            </select>
          </label>
        </div>

        {programs.length === 0 ? (
          <div className="profile-card profile-empty">
            <h3>No programs yet</h3>
            <p>
              Your programs and session progress will appear here once you get
              started.
            </p>
          </div>
        ) : filteredPrograms.length === 0 ? (
          <div className="profile-card profile-empty">
            <h3>No matching programs</h3>
            <p>Choose another filter to see the rest of your programs.</p>
          </div>
        ) : (
          <div className="profile-program-grid">
            {filteredPrograms.map((program) => {
              const goalMet =
                program.sessionsThisWeek >= program.weeklyTarget

              return (
                <article className="profile-card" key={program.id}>
                  <span
                    className={`profile-badge ${
                      goalMet ? 'profile-badge-complete' : ''
                    }`}
                  >
                    {goalMet ? 'Weekly goal met' : 'In progress'}
                  </span>

                  <h3 className="profile-program-name">{program.name}</h3>
                  <p>{program.focus}</p>

                  <div className="profile-program-progress">
                    <span>This week</span>
                    <strong>
                      {program.sessionsThisWeek} / {program.weeklyTarget}{' '}
                      {program.weeklyTarget === 1 ? 'session' : 'sessions'}
                    </strong>
                  </div>

                  <progress
                    className="profile-progress"
                    value={Math.min(
                      program.sessionsThisWeek,
                      program.weeklyTarget,
                    )}
                    max={program.weeklyTarget}
                    aria-label={`${program.name} weekly goal completion`}
                  />

                  <details className="profile-exercises">
                    <summary>
                      View exercises ({program.exercises.length})
                    </summary>
                    <ul>
                      {program.exercises.map((exercise) => (
                        <li key={exercise}>{exercise}</li>
                      ))}
                    </ul>
                  </details>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </main>
  )
}

export default ProfilePage
