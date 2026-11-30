
import { Link } from 'react-router-dom'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'

function readStoredLessons() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    const results = raw ? JSON.parse(raw) : {}

    return results && typeof results === 'object'
      ? Object.entries(results)
          .filter(([, result]) => result && typeof result === 'object')
          .map(([id, result]) => ({ ...result, id }))
      : []
  } catch {
    return []
  }
}

function formatSeconds(ms = 0) {
  return `${(ms / 1000).toFixed(1)}s`
}

function ProfileLessonProgress() {
  const lessons = readStoredLessons()

  return (
    <section aria-labelledby="profile-lessons-title">
      <div className="profile-programs-heading">
        <h2 id="profile-lessons-title">My stretch lessons</h2>
      </div>

      <p className="profile-milestone-intro">
        Track your latest stretching results and see how your
        performance improves.
      </p>

      {lessons.length === 0 ? (
        <div className="profile-card profile-empty">
          <h3>No recorded lessons yet</h3>
          <p>
            Complete a stretch lesson on the home page to see
            your results here.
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
              Math.min(100, Number(lesson.completionPct) || 0),
            )

            const title = lesson.title || lesson.id
              .replace(/[-_]/g, ' ')
              .replace(/\b\w/g, (letter) => letter.toUpperCase())

            return (
              <article className="profile-card" key={lesson.id}>
                <span className={`profile-badge ${
                  score === 100 ? 'profile-badge-complete' : ''
                }`}>
                  {score === 100 ? 'Goal reached' : 'Recorded'}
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
                    <strong>{lesson.peakProximity ?? 0}%</strong>
                  </div>

                  <div>
                    <span>On-target hold</span>
                    <strong>
                      {formatSeconds(lesson.onTargetHoldMs)}
                    </strong>
                  </div>

                  <div>
                    <span>Target hold</span>
                    <strong>{lesson.targetHoldSeconds ?? 0}s</strong>
                  </div>

                  <div>
                    <span>Total hold</span>
                    <strong>
                      {formatSeconds(lesson.totalHoldMs)}
                    </strong>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <p className="profile-milestone-intro profile-lesson-note">
        Results reflect your most recent recorded attempt at each stretch.
      </p>
    </section>
  )
}

export default ProfileLessonProgress
