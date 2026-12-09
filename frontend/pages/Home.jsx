import { useCallback, useEffect, useRef, useState } from 'react'
import CameraFeed from '../Components/CameraFeed'
import {
  STRETCH_LESSONS,
  evaluateStretchFrame,
} from '../data/stretchLessons'
// keep account streak current for club rankings
import { getUserStreakDays, readCurrentUser, saveCurrentUser } from '../data/currentUser'
// keep account streak current for club rankings
import './Home.css'

const LESSON_STORAGE_KEY = 'stretchmaster_lesson_results_v1'
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '')

async function syncLessonCompletionToBackend(lessonId, holdSeconds) {
  if (!API_BASE_URL) return null
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/lessons/${encodeURIComponent(lessonId)}/complete`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ holdSeconds }),
      }
    )
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

function loadSavedLessonResults() {
  try {
    const raw = window.localStorage.getItem(LESSON_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`
}

// update profile streak after completed stretching sessions
function recordStretchingDay() {
  const user = readCurrentUser()
  if (!user) return

  const today = new Date().toISOString().slice(0, 10)
  if (user.lastActiveDate === today) return

  const previousDate = user.lastActiveDate
    ? new Date(`${user.lastActiveDate}T00:00:00.000Z`)
    : null
  const todayDate = new Date(`${today}T00:00:00.000Z`)
  const daysSincePrevious = previousDate
    ? Math.round((todayDate - previousDate) / 86_400_000)
    : null
  const streakDays =
    daysSincePrevious === 1 ? getUserStreakDays(user) + 1 : 1

  saveCurrentUser({ streakDays, lastActiveDate: today })
}
// update profile streak after completed stretching sessions

function Home() {
  const [activeLessonId, setActiveLessonId] = useState(null)
  const [lessonResults, setLessonResults] = useState(loadSavedLessonResults)
  const [liveStatus, setLiveStatus] = useState({
    proximity: 0,
    isOnTarget: false,
    feedback: 'Click a lesson on the left to start tracking.',
    totalHoldMs: 0,
    onTargetHoldMs: 0,
  })

  const activeLesson =
    STRETCH_LESSONS.find((lesson) => lesson.id === activeLessonId) || null

  // Mutable refs for high-frequency pose/timer updates without stale closures
  const lastFrameTimeRef = useRef(null)
  const sessionStatsRef = useRef({
    totalHoldMs: 0,
    onTargetHoldMs: 0,
    peakProximity: 0,
    latestProximity: 0,
    latestIsOnTarget: false,
    latestFeedback: 'Get into position for the stretch.',
  })

  // Reset session metrics whenever a lesson starts
  useEffect(() => {
    lastFrameTimeRef.current = performance.now()
    sessionStatsRef.current = {
      totalHoldMs: 0,
      onTargetHoldMs: 0,
      peakProximity: 0,
      latestProximity: 0,
      latestIsOnTarget: false,
      latestFeedback: activeLesson
        ? `Target pose ready: ${activeLesson.cue}`
        : 'Click a lesson on the left to start tracking.',
    }

    setLiveStatus({
      proximity: 0,
      isOnTarget: false,
      feedback: sessionStatsRef.current.latestFeedback,
      totalHoldMs: 0,
      onTargetHoldMs: 0,
    })
  }, [activeLesson])

  const handlePoseResults = useCallback(
    (results) => {
      if (!activeLesson) return

      const now = performance.now()
      const deltaMs =
        lastFrameTimeRef.current !== null
          ? Math.min(250, Math.max(0, now - lastFrameTimeRef.current))
          : 0
      lastFrameTimeRef.current = now

      const landmarks = results?.landmarks?.[0] || null
      const { proximity, isOnTarget, feedback } = evaluateStretchFrame(
        activeLesson,
        landmarks
      )

      const stats = sessionStatsRef.current

      // Count partial effort even if not yet at full target pose
      if (landmarks && proximity >= 20) {
        stats.totalHoldMs += deltaMs
      }

      // Count dedicated hold time when within target angle tolerance
      if (landmarks && isOnTarget) {
        stats.onTargetHoldMs += deltaMs
      }

      stats.peakProximity = Math.max(stats.peakProximity, proximity)
      stats.latestProximity = proximity
      stats.latestIsOnTarget = isOnTarget
      stats.latestFeedback = feedback

      setLiveStatus({
        proximity,
        isOnTarget,
        feedback,
        totalHoldMs: stats.totalHoldMs,
        onTargetHoldMs: stats.onTargetHoldMs,
      })
    },
    [activeLesson]
  )

  const handleSelectLesson = (lessonId) => {
    if (activeLessonId === lessonId) return
    setActiveLessonId(lessonId)
  }

  const handleFinishLesson = () => {
    if (!activeLesson) return

    const stats = sessionStatsRef.current
    // keep account streak in sync with completed lessons
    if (stats.totalHoldMs > 0) recordStretchingDay()
    // keep account streak in sync with completed lessons

    const targetHoldMs = activeLesson.targetHoldSeconds * 1000
    const holdRatio = Math.min(1, stats.onTargetHoldMs / targetHoldMs)
    const partialBonus = Math.min(1, stats.totalHoldMs / targetHoldMs) * 0.25
    const completionPct = Math.round(
      Math.min(100, (stats.peakProximity * 0.55) + (holdRatio + partialBonus) * 45)
    )

    const nextResults = {
      ...lessonResults,
      [activeLesson.id]: {
        id: activeLesson.id,
        title: activeLesson.title,
        completionPct,
        peakProximity: stats.peakProximity,
        totalHoldMs: stats.totalHoldMs,
        onTargetHoldMs: stats.onTargetHoldMs,
        targetHoldSeconds: activeLesson.targetHoldSeconds,
        completedAt: new Date().toISOString(),
      },
    }

    setLessonResults(nextResults)
    try {
      window.localStorage.setItem(LESSON_STORAGE_KEY, JSON.stringify(nextResults))
    } catch {
      // Ignore storage quota or privacy-mode errors
    }

    setActiveLessonId(null)

    const holdSeconds = Math.round(stats.totalHoldMs / 1000)
    void syncLessonCompletionToBackend(activeLesson.id, holdSeconds).then((data) => {
      if (data?.stats) {
        saveCurrentUser({
          totalMinutes: data.stats.totalMinutes,
          streakDays: data.stats.streakDays,
          lastActiveDate: data.stats.lastActiveDate,
        })
      }
    })
  }

  return (
    <main
      className={`home-container ${
        activeLesson ? 'home-container--focus' : ''
      }`}
    >
      {/* Left Column: Stretch Lesson Cards */}
      <aside className="home-sidebar left-sidebar">
        <h2>Lessons</h2>

        <div className="lesson-list">
          {STRETCH_LESSONS.map((lesson) => {
            const isSelected = lesson.id === activeLessonId
            const saved = lessonResults[lesson.id]

            return (
              <button
                key={lesson.id}
                type="button"
                className={`lesson-card ${isSelected ? 'is-active' : ''}`}
                onClick={() => handleSelectLesson(lesson.id)}
              >
                <img
                  src={lesson.image}
                  alt={lesson.title}
                  className="lesson-card-thumb"
                />
                <div className="lesson-card-label">
                  <strong>{lesson.title}</strong>
                  <span>
                    {saved
                      ? `${saved.completionPct}% • Peak ${saved.peakProximity}%`
                      : `${lesson.targetHoldSeconds}s target`}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* Center Column: Camera + Live Target Guide */}
      <section className="home-center">
        <div className="camera-placeholder">
          <CameraFeed onResults={handlePoseResults} />
        </div>

        {activeLesson && (
          <div className="lesson-guide-card">
            <img src={activeLesson.image} alt={activeLesson.title} />

            <div className="lesson-guide-info">
              <div className="lesson-guide-top">
                <strong>{activeLesson.title}</strong>
                <span
                  className={`target-pill ${
                    liveStatus.isOnTarget ? 'is-on-target' : ''
                  }`}
                >
                  {liveStatus.isOnTarget
                    ? 'On Target'
                    : `${liveStatus.proximity}% to Target`}
                </span>
              </div>

              <p className="lesson-guide-feedback">{liveStatus.feedback}</p>

              <div className="lesson-guide-timers">
                <span>On-target hold: {formatSeconds(liveStatus.onTargetHoldMs)}</span>
                <span>Active time: {formatSeconds(liveStatus.totalHoldMs)}</span>
              </div>
            </div>

            <button
              type="button"
              className="finish-lesson-btn"
              onClick={handleFinishLesson}
            >
              Done
            </button>
          </div>
        )}
      </section>

      {/* Right Column: Lesson Progress Summary */}
      <aside className="home-sidebar right-sidebar">
        <h2>Progress</h2>

        <div className="progress-summary-list">
          {STRETCH_LESSONS.map((lesson) => {
            const result = lessonResults[lesson.id]

            return (
              <div key={lesson.id} className="progress-item">
                <div className="progress-item-header">
                  <strong>{lesson.title}</strong>
                  <span>{result ? `${result.completionPct}%` : '—'}</span>
                </div>

                {result ? (
                  <p className="progress-item-detail">
                    Closest: {result.peakProximity}% • Held:{' '}
                    {formatSeconds(result.onTargetHoldMs)} /{' '}
                    {formatSeconds(result.totalHoldMs)} total
                  </p>
                ) : (
                  <p className="progress-item-detail">Not completed yet</p>
                )}
              </div>
            )
          })}
        </div>
      </aside>
    </main>
  )
}

export default Home