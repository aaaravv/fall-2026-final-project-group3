
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { STRETCH_LESSONS } from '../data/stretchLessons'
import './ProfilePerformance.css'

const lessonRegions = {
  'hamstring-reach': 'lower',
  'touch-toes': 'lower',
  'shoulder-opener': 'upper',
}

function normalizeNumber(value, max = Infinity) {
  const number = Number(value)
  return Number.isFinite(number)
    ? Math.min(max, Math.max(0, number))
    : 0
}

function ProfilePerformance({ storedLessons = {} }) {
  const [region, setRegion] = useState('all')

  const lessons = STRETCH_LESSONS.map((lesson) => {
    const result = storedLessons?.[lesson.id]
    const recorded =
      result != null &&
      result.completionPct != null &&
      Number.isFinite(Number(result.completionPct))

    return {
      ...lesson,
      region: lessonRegions[lesson.id],
      recorded,
      score: normalizeNumber(result?.completionPct, 100),
      hold: normalizeNumber(result?.onTargetHoldMs) / 1000,
      peak: normalizeNumber(result?.peakProximity, 100),
    }
  })

  const recorded = lessons.filter((lesson) => lesson.recorded)

  const averageScore = recorded.length
    ? Math.round(
        recorded.reduce((sum, lesson) => sum + lesson.score, 0) /
          recorded.length
      )
    : null

  const totalHold = recorded.reduce(
    (sum, lesson) => sum + lesson.hold, 0
  )

  const targetsReached = recorded.filter(
    (lesson) => lesson.hold >= lesson.targetHoldSeconds
  ).length

  const visibleLessons = lessons.filter(
    (lesson) => region === 'all' || lesson.region === region
  )

  // Prioritize unexplored lessons, then the lowest recorded score.
  const untried = lessons.find((lesson) => !lesson.recorded)

  const weakest = [...recorded].sort(
    (a, b) => a.score - b.score
  )[0]

  const recommendation = untried || weakest

  function downloadReport() {
    const rows = [
      [
        'Lesson',
        'Completion score (%)',
        'Peak proximity (%)',
        'On-target hold (seconds)',
        'Target hold (seconds)',
      ],
      ...recorded.map((lesson) => [
        lesson.title,
        lesson.score,
        lesson.peak,
        lesson.hold.toFixed(1),
        lesson.targetHoldSeconds,
      ]),
    ]

    const csv = rows.map((row) =>
      row.map((value) =>
        `"${String(value).replace(/"/g, '""')}"`
      ).join(',')
    ).join('\n')

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'StretchMaster-Performance.csv'

    document.body.appendChild(link)
    link.click()
    link.remove()

    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section
      className="sm-performance"
      aria-labelledby="sm-performance-title"
    >
      <div className="sm-performance-header">
        <span className="sm-performance-eyebrow">
          STRETCHMASTER PERFORMANCE CENTER
        </span>
        <h2 id="sm-performance-title">
          Your stretching journey
        </h2>
        <p>
          Explore your recorded performance and discover
          your next challenge.
        </p>
      </div>

      <div className="sm-performance-stats">
        <div className="sm-performance-stat">
          <span>Average score</span>
          <strong>
            {averageScore === null ? '—' : `${averageScore}%`}
          </strong>
        </div>

        <div className="sm-performance-stat">
          <span>Lessons tried</span>
          <strong>{recorded.length}/{lessons.length}</strong>
        </div>

        <div className="sm-performance-stat">
          <span>On-target hold</span>
          <strong>{totalHold.toFixed(1)}s</strong>
        </div>

        <div className="sm-performance-stat">
          <span>Hold targets met</span>
          <strong>{targetsReached}/{lessons.length}</strong>
        </div>
      </div>

      <div className="sm-performance-map">
        <h3>Explore your body map</h3>

        <div
          className="sm-performance-filters"
          aria-label="Filter by body region"
          role="group"
        >
          {[
            ['all', 'Full body'],
            ['upper', 'Upper body'],
            ['lower', 'Lower body'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={region === value}
              className={region === value ? 'is-active' : ''}
              onClick={() => setRegion(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="sm-performance-map-grid">
          <svg
            className="sm-performance-body"
            viewBox="0 0 180 260"
            aria-hidden="true"
          >
            <circle cx="90" cy="25" r="17" fill="#938ba9" />

            <path
              d="M80 44 L100 44 L110 57 L117 105
                 L105 137 L75 137 L63 105 L70 57 Z"
              fill="#938ba9"
            />

            <g className={
              region === 'lower'
                ? 'sm-body-region'
                : 'sm-body-region is-highlighted'
            }>
              <path d="M68 59 L43 100 L32 141" />
              <path d="M112 59 L137 100 L148 141" />
            </g>

            <g className={
              region === 'upper'
                ? 'sm-body-region'
                : 'sm-body-region is-highlighted'
            }>
              <path d="M78 132 L69 185 L61 235" />
              <path d="M102 132 L111 185 L119 235" />
              <path d="M61 235 L49 242" />
              <path d="M119 235 L131 242" />
            </g>
          </svg>

          <div className="sm-performance-results">
            {visibleLessons.map((lesson) => (
              <div
                className="sm-performance-result"
                key={lesson.id}
              >
                <div className="sm-performance-result-title">
                  <strong>{lesson.title}</strong>
                  <span>
                    {lesson.recorded
                      ? `${lesson.score}%`
                      : 'Not tried'}
                  </span>
                </div>

                <div
                  className="sm-performance-track"
                  role="progressbar"
                  aria-label={`${lesson.title} score`}
                  aria-valuenow={
                    lesson.recorded ? lesson.score : undefined
                  }
                  aria-valuetext={
                    lesson.recorded ? undefined : 'Not tried'
                  }
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div style={{ width: `${lesson.score}%` }} />
                </div>

                <p>
                  {lesson.recorded
                    ? `${lesson.hold.toFixed(1)}s of ${
                        lesson.targetHoldSeconds
                      }s target hold`
                    : `${lesson.targetHoldSeconds}s target hold`}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {recommendation && (
        <div className="sm-performance-challenge">
          <span className="sm-performance-eyebrow">
            YOUR NEXT CHALLENGE
          </span>
          <h3>{recommendation.title}</h3>
          <p>
            {untried
              ? 'Try a new lesson to build a more complete performance profile.'
              : 'Revisit your lowest-scoring lesson and work toward your target hold.'}
          </p>
          <Link to="/home">Explore lessons →</Link>
        </div>
      )}

      <div className="sm-performance-footer">
        <p>
          Based on the latest recorded attempt for each
          stretch saved in this browser.
        </p>
        <button
          type="button"
          onClick={downloadReport}
          disabled={!recorded.length}
        >
          ↓ Download performance report
        </button>
      </div>
    </section>
  )
}

export default ProfilePerformance