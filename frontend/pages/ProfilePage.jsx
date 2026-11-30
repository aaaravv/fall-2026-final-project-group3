import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { STRETCH_LESSONS } from '../data/stretchLessons'
import './ProfilePage.css'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'
const USER_STORAGE_KEYS = [
  'stretchmaster_user',
  'stretchmaster_current_user',
  'user',
]

function readStoredLessons() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function readSignedInUser() {
  for (const key of USER_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        const name =
          parsed.name ||
          parsed.fullName ||
          parsed.displayName ||
          parsed.email ||
          'Member'
        return {
          name,
          email: parsed.email || '',
        }
      }
      if (typeof parsed === 'string' && parsed.trim()) {
        return { name: parsed.trim(), email: '' }
      }
    } catch {
      const raw = window.localStorage.getItem(key)
      if (raw && raw.trim()) {
        return { name: raw.trim(), email: '' }
      }
    }
  }
  return { name: 'Member', email: '' }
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
  const [user] = useState(readSignedInUser)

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
      {/* Back Arrow to Home */}
      <Link
        to="/home"
        className="home-nav-arrow left-arrow"
        aria-label="Go to Home"
      >
        ←
      </Link>

      <header className="profile-heading">
        <p className="profile-brand">StretchMaster</p>
        <h1>My profile</h1>
        <p>Keep track of your lessons, programs, and weekly progress.</p>
      </header>

      <section className="profile-card profile-identity" aria-label="Profile">
        <div className="profile-avatar" aria-hidden="true">
          {getInitials(user.name)}
        </div>

        <div>
          <h2>{user.name}</h2>
          <p>
            {user.email
              ? user.email
              : 'Your stretching progress, all in one place.'}
          </p>
        </div>
      </section>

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

import { useState } from 'react'
import { Link } from 'react-router-dom'
import './ProfilePage.css'
import StretchMilestones from '../Components/StretchMilestones'

const demoPrograms = [
  {
    id: 'upper-body',
    name: 'Upper body mobility',
    focus: 'Shoulders and upper body',
    sessionsThisWeek: 2,
    weeklyTarget: 3,
    totalSessions: 6,
    exercises: ['Shoulder stretch', 'Cross-body stretch'],
  },
  {
    id: 'lower-body',
    name: 'Lower body flexibility',
    focus: 'Legs and lower body',
    sessionsThisWeek: 1,
    weeklyTarget: 1,
    totalSessions: 2,
    exercises: ['Hamstring stretch', 'Calf stretch'],
  },
]

function ProfilePage() {
  const [showDemo, setShowDemo] = useState(true)
  const [filter, setFilter] = useState('all')
  const [weeklyTargets, setWeeklyTargets] = useState({})

  const programs = showDemo
    ? demoPrograms.map((program) => ({
        ...program,
        weeklyTarget: weeklyTargets[program.id] ?? program.weeklyTarget,
      }))
    : []

  function updateWeeklyTarget(programId, value) {
    const target = Number(value)

    if (!Number.isInteger(target) || target < 1 || target > 7) return

    setWeeklyTargets((previous) => ({
      ...previous,
      [programId]: target,
    }))
  }

  const weeklySessions = programs.reduce(
    (total, program) => total + program.sessionsThisWeek,
    0,
  )

  const weeklyTarget = programs.reduce(
    (total, program) => total + program.weeklyTarget,
    0,
  )

  const totalSessions = programs.reduce(
    (total, program) => total + program.totalSessions,
    0,
  )

  const creditedSessions = programs.reduce(
    (total, program) =>
      total + Math.min(program.sessionsThisWeek, program.weeklyTarget),
    0,
  )

  const remainingSessions = weeklyTarget - creditedSessions

  const weeklyProgress = weeklyTarget > 0
    ? Math.min(Math.round((creditedSessions / weeklyTarget) * 100), 100)
    : 0

  const filteredPrograms = programs.filter((program) => {
    const goalMet = program.sessionsThisWeek >= program.weeklyTarget

    if (filter === 'in-progress') return !goalMet
    if (filter === 'goal-met') return goalMet
    return true
  })

  return (
    <main className="profile-page">
      {/* Back Arrow to Home */}
      <Link
        to="/home"
        className="home-nav-arrow left-arrow"
        aria-label="Go to Home"
      >
        ←
      </Link>

      <header className="profile-heading">
        <p className="profile-brand">StretchMaster</p>
        <h1>My profile</h1>
        <p>Keep track of your programs and the progress you make each week.</p>
      </header>

      <aside className="profile-preview" aria-label="Preview controls">
        <div>
          <strong>Profile preview</strong>
          <p>
            {showDemo
              ? 'Sample activity. Goal changes reset when you leave or refresh this page.'
              : 'Showing how the page looks before activity is available.'}
          </p>
        </div>

        <label className="profile-demo-toggle">
          <input
            type="checkbox"
            checked={showDemo}
            onChange={(event) => setShowDemo(event.target.checked)}
          />
          Show sample data
        </label>
      </aside>

      <section className="profile-card profile-identity" aria-label="Profile">
        <div className="profile-avatar" aria-hidden="true">
          {showDemo ? 'DM' : 'SM'}
        </div>

        <div>
          <h2>{showDemo ? 'Demo member' : 'Your profile'}</h2>
          <p>Your stretching progress, all in one place.</p>
        </div>
      </section>

      <section className="profile-stats" aria-label="Activity summary">
        <div className="profile-card profile-stat">
          <span>Total sessions</span>
          <strong>{totalSessions}</strong>
          <p>Completed across your programs</p>
        </div>

        <div className="profile-card profile-stat">
          <span>This week</span>
          <strong>{weeklySessions}</strong>
          <p>Sessions completed this week</p>
        </div>

        <div className="profile-card profile-stat">
          <span>My programs</span>
          <strong>{programs.length}</strong>
          <p>Programs in your routine</p>
        </div>
      </section>

      <section className="profile-card" aria-labelledby="weekly-progress-title">
        <div className="profile-goal-overview">
          <div
            className="profile-goal-ring"
            style={{ '--goal-progress': `${weeklyProgress}%` }}
            aria-hidden="true"
          >
            <span>{weeklyTarget > 0 ? `${weeklyProgress}%` : '—'}</span>
          </div>

          <div className="profile-goal-content">
            <h2 id="weekly-progress-title">Weekly goal</h2>
            <p>
              {weeklyTarget > 0
                ? `${creditedSessions} of ${weeklyTarget} planned sessions completed`
                : 'Your weekly goal will appear when you have a program.'}
            </p>

            <progress
              className="profile-progress"
              value={weeklyProgress}
              max="100"
              aria-label="Weekly session goal completion"
            />

            <p className="profile-goal-message" aria-live="polite">
              {weeklyTarget === 0
                ? 'No activity to display yet.'
                : remainingSessions === 0
                  ? 'All weekly goals met!'
                  : `${remainingSessions} planned ${
                      remainingSessions === 1 ? 'session' : 'sessions'
                    } left this week.`}
            </p>

            <p className="profile-progress-note">
              Each program counts toward its own weekly target.
            </p>

            {showDemo && (
              <button
                type="button"
                className="profile-reset-goals"
                onClick={() => setWeeklyTargets({})}
              >
                Reset sample goals
              </button>
            )}
          </div>
        </div>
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
              Your programs and session progress will appear here once
              you get started.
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

                  <label className="profile-goal-control">
                    Weekly target
                    <select
                      value={program.weeklyTarget}
                      onChange={(event) =>
                        updateWeeklyTarget(program.id, event.target.value)
                      }
                      aria-label={`${program.name} weekly session target`}
                    >
                      {Array.from({ length: 7 }, (_, index) => index + 1).map(
                        (target) => (
                          <option key={target} value={target}>
                            {target} {target === 1 ? 'session' : 'sessions'}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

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
      <StretchMilestones showDemo={showDemo} />
    </main>
  )
}

export default ProfilePage