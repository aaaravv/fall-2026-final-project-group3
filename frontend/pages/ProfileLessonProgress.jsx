import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest, isBackendConfigured } from '../data/api'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'

function readStoredLessons() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    const results = raw ? JSON.parse(raw) : {}

    return results && typeof results === 'object' && !Array.isArray(results)
      ? Object.entries(results)
          .filter(([, result]) => result && typeof result === 'object')
          .map(([id, result]) => ({ ...result, id: result.id || id }))
      : []
  } catch {
    return []
  }
}

function formatSeconds(ms = 0) {
  const safeMs = Number(ms)
  return `${((Number.isFinite(safeMs) && safeMs > 0 ? safeMs : 0) / 1000).toFixed(1)}s`
}

function formatCompletedDate(completedAt) {
  if (!completedAt) return 'Recently'
  const parsed = Date.parse(completedAt)
  if (!Number.isFinite(parsed)) return 'Recently'
  return new Date(parsed).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

function ProfileLessonProgress({ lessons: propLessons }) {
  const [remoteLessons, setRemoteLessons] = useState(null)

  useEffect(() => {
    if (Array.isArray(propLessons) || !isBackendConfigured()) return undefined
    let isCancelled = false

    apiRequest('/api/lessons/progress')
      .then((data) => {
        if (isCancelled || !Array.isArray(data?.completions)) return
        setRemoteLessons(
          data.completions.map((c) => ({
            id: c.lessonId,
            totalHoldMs: (Number(c.holdSeconds) || 0) * 1000,
            status: 'complete',
            completedAt: c.completedAt,
          }))
        )
      })
      .catch(() => {})

    return () => {
      isCancelled = true
    }
  }, [propLessons])

  const rawLessons = Array.isArray(propLessons)
    ? propLessons
    : remoteLessons ?? (isBackendConfigured() ? [] : readStoredLessons())
  const lessons = [...rawLessons].sort((a, b) => {
    const aTime = Date.parse(a.completedAt || '') || 0
    const bTime = Date.parse(b.completedAt || '') || 0
    return bTime - aTime
  })

  return (
    <section aria-labelledby="profile-lessons-title">
      <div className="profile-programs-heading">
        <h2 id="profile-lessons-title">My stretch lessons</h2>
        {lessons.length > 0 && (
          <Link className="profile-lesson-link profile-lesson-link--compact" to="/home">
            Practice lessons →
          </Link>
        )}
      </div>

      <p className="profile-milestone-intro">
        Latest results recorded from your completed stretch sessions.
      </p>

      {lessons.length === 0 ? (
        <div className="profile-card profile-empty">
          <h3>No recorded lessons yet</h3>
          <p>
            Complete a stretch lesson on the home page to see your results here.
          </p>
          <Link className="profile-lesson-link" to="/home">
            Explore stretch lessons →
          </Link>
        </div>
      ) : (
        <div className="profile-program-grid">
          {lessons.map((lesson) => {
            const score = Math.max(
              0,
              Math.min(100, Math.round(Number(lesson.completionPct) || 0)),
            )
            const peakProximity = Math.max(
              0,
              Math.min(100, Math.round(Number(lesson.peakProximity) || 0)),
            )

            const title =
              lesson.title ||
              lesson.id
                .replace(/[-_]/g, ' ')
                .replace(/\b\w/g, (letter) => letter.toUpperCase())

            const isComplete =
              lesson.status === 'complete' || (!lesson.status && score === 100)
            const isAlmostComplete = lesson.status === 'almost-complete'
            const badgeText = isAlmostComplete
              ? 'Almost complete'
              : lesson.status === 'incomplete'
                ? 'Incomplete'
                : isComplete
                  ? 'Complete'
                  : 'Recorded'

            return (
              <article className="profile-card" key={lesson.id}>
                <span
                  className={`profile-badge ${
                    isComplete
                      ? 'profile-badge-complete'
                      : isAlmostComplete
                        ? 'profile-badge-almost'
                        : ''
                  }`}
                >
                  {badgeText}
                </span>

                <h3 className="profile-program-name">{title}</h3>

                <div className="profile-program-progress">
                  <span>Completion score</span>
                  <strong>{score}%</strong>
                </div>

                <progress
                  className="profile-progress"
                  value={score}
                  max="100"
                  aria-label={`${title} completion score`}
                />

                <div className="profile-lesson-metrics">
                  <div>
                    <span>Peak proximity</span>
                    <strong>{peakProximity}%</strong>
                  </div>

                  <div>
                    <span>On-target hold</span>
                    <strong>
                      {formatSeconds(lesson.onTargetHoldMs)}
                      {lesson.targetHoldSeconds ? ` / ${lesson.targetHoldSeconds}s` : ''}
                    </strong>
                  </div>

                  <div>
                    <span>Total active hold</span>
                    <strong>{formatSeconds(lesson.totalHoldMs)}</strong>
                  </div>

                  <div>
                    <span>Last completed</span>
                    <strong>{formatCompletedDate(lesson.completedAt)}</strong>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export default ProfileLessonProgress
