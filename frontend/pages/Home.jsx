import { useCallback, useEffect, useRef, useState } from 'react'
import CameraFeed from '../Components/CameraFeed'
import { Link } from 'react-router-dom'
import {
  MAX_SESSION_PACK_SIZE,
  PACK_DURATION_OPTIONS,
  STRETCH_LESSONS,
  evaluateStretchFrame,
} from '../data/stretchLessons'
import {
  appendSessionLog,
  getEasternDateKey,
  getLocalDateKey,
  readStoredLessons,
  saveStoredLessons,
} from '../data/lessonTracking'
// keep account streak current for club rankings
import { getUserStreakDays, readCurrentUser, saveCurrentUser } from '../data/currentUser'
import { apiRequest } from '../data/api'
import './Home.css'

async function syncCompletedSessionToBackend(startedAt, endedAt, records) {
  if (!records || records.length === 0) return

  try {
    await apiRequest('/api/sessions', {
      method: 'POST',
      body: {
        startedAt,
        endedAt,
        lessons: records.map((rec) => ({
          lessonId: rec.id,
          holdSeconds: Math.round((Number(rec.totalHoldMs) || 0) / 1000),
          completed: rec.status === 'complete',
        })),
      },
    })
  } catch (error) {
    console.error('Unable to sync completed session to backend.', error)
  }

  for (const rec of records) {
    if (rec.status !== 'complete' && (Number(rec.totalHoldMs) || 0) <= 0) continue
    try {
      const data = await apiRequest(
        `/api/lessons/${encodeURIComponent(rec.id)}/complete`,
        {
          method: 'POST',
          body: {
            holdSeconds: Math.round((Number(rec.totalHoldMs) || 0) / 1000),
          },
        }
      )
      if (data?.stats) {
        saveCurrentUser({
          totalMinutes: data.stats.totalMinutes,
          streakDays: data.stats.streakDays,
          lastActiveDate: data.stats.lastActiveDate,
        })
      }
    } catch (error) {
      console.error('Unable to sync lesson completion to backend.', error)
    }
  }
}

function formatSeconds(ms = 0) {
  const safeMs = Number(ms)
  return `${((Number.isFinite(safeMs) && safeMs > 0 ? safeMs : 0) / 1000).toFixed(1)}s`
}

function formatCountdown(ms = 0) {
  const secs = Math.max(0, Math.ceil(ms / 1000))
  return `${secs}s`
}

// update profile streak after completed stretching sessions
function recordStretchingDay() {
  const user = readCurrentUser()
  if (!user) return

  const today = getEasternDateKey()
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

function createPackItem(lesson, durationSeconds = 30) {
  return {
    packItemId: `${lesson.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lessonId: lesson.id,
    durationSeconds,
  }
}

function Home() {
  const [lessonResults, setLessonResults] = useState(readStoredLessons)
  const [sessionPack, setSessionPack] = useState(() => [
    createPackItem(STRETCH_LESSONS[0], 30),
  ])
  const [isDragOverPack, setIsDragOverPack] = useState(false)
  const [activeSession, setActiveSession] = useState(null)
  const [lastSessionReport, setLastSessionReport] = useState(null)
  const [sessionNotice, setSessionNotice] = useState('')
  const [lessonRemainingMs, setLessonRemainingMs] = useState(0)

  const [liveStatus, setLiveStatus] = useState({
    angle: null,
    targetAngle: null,
    proximity: 0,
    isOnTarget: false,
    feedback: 'Build your lesson pack on the left and start a session.',
    totalHoldMs: 0,
    onTargetHoldMs: 0,
  })

  const currentPackItem = activeSession
    ? activeSession.items[activeSession.currentIndex] || null
    : null

  const activeLesson = currentPackItem
    ? STRETCH_LESSONS.find((lesson) => lesson.id === currentPackItem.lessonId) || null
    : null

  // Mutable refs for high-frequency pose/timer updates without stale closures
  const lastFrameTimeRef = useRef(null)
  const lessonStartTimeRef = useRef(null)
  const sessionStatsRef = useRef({
    totalHoldMs: 0,
    onTargetHoldMs: 0,
    peakProximity: 0,
    latestAngle: null,
    latestProximity: 0,
    latestIsOnTarget: false,
    latestFeedback: 'Get into position for the stretch.',
  })

  const resetLessonTracking = useCallback((lesson, packItem) => {
    lastFrameTimeRef.current = performance.now()
    lessonStartTimeRef.current = lesson ? Date.now() : null
    const initialFeedback = lesson
      ? `Target pose ready: ${lesson.cue}`
      : 'Build your lesson pack on the left and start a session.'

    sessionStatsRef.current = {
      totalHoldMs: 0,
      onTargetHoldMs: 0,
      peakProximity: 0,
      latestAngle: null,
      latestProximity: 0,
      latestIsOnTarget: false,
      latestFeedback: initialFeedback,
    }

    setLessonRemainingMs(packItem ? packItem.durationSeconds * 1000 : 0)
    setLiveStatus({
      angle: null,
      targetAngle: lesson?.targetAngle ?? null,
      proximity: 0,
      isOnTarget: false,
      feedback: initialFeedback,
      totalHoldMs: 0,
      onTargetHoldMs: 0,
    })
  }, [])

  const finalizeCurrentLesson = useCallback(
    (endedEarly = false) => {
      if (!activeSession || !currentPackItem || !activeLesson) return

      const stats = sessionStatsRef.current
      const durationMs = currentPackItem.durationSeconds * 1000
      const holdRatio = Math.min(1, stats.onTargetHoldMs / durationMs)
      const activeRatio = Math.min(1, stats.totalHoldMs / durationMs)
      const completionPct = Math.round(
        Math.min(
          100,
          stats.peakProximity * 0.45 + (holdRatio * 0.4 + activeRatio * 0.35) * 55
        )
      )

      const metComplete = stats.onTargetHoldMs >= 10_000
      const status = metComplete
        ? 'complete'
        : stats.onTargetHoldMs >= 100
          ? 'almost-complete'
          : 'incomplete'
      const completedAt = new Date().toISOString()

      const lessonRecord = {
        id: activeLesson.id,
        title: activeLesson.title,
        durationSeconds: currentPackItem.durationSeconds,
        completionPct,
        peakProximity: stats.peakProximity,
        totalHoldMs: stats.totalHoldMs,
        onTargetHoldMs: stats.onTargetHoldMs,
        targetHoldSeconds: currentPackItem.durationSeconds,
        status,
        completedAt,
      }

      const nextStored = {
        ...lessonResults,
        [activeLesson.id]: lessonRecord,
      }
      setLessonResults(nextStored)
      saveStoredLessons(nextStored)

      const updatedRecords = [...activeSession.completedRecords, lessonRecord]
      const isLastLesson =
        activeSession.currentIndex >= activeSession.items.length - 1

      if (!isLastLesson && !endedEarly) {
        const nextIndex = activeSession.currentIndex + 1
        const nextPackItem = activeSession.items[nextIndex]
        const nextLesson =
          STRETCH_LESSONS.find((l) => l.id === nextPackItem?.lessonId) || null
        resetLessonTracking(nextLesson, nextPackItem)
        setActiveSession({
          ...activeSession,
          currentIndex: nextIndex,
          completedRecords: updatedRecords,
        })
        return
      }

      // If ending early on an incomplete pack, mark remaining unstarted lessons incomplete?
      // Only log lessons actually started/attempted in this session.
      const totalActiveHoldMs = updatedRecords.reduce(
        (sum, rec) => sum + (Number(rec.totalHoldMs) || 0),
        0
      )
      if (totalActiveHoldMs > 0) {
        recordStretchingDay()
      }

      const finishedAt = new Date().toISOString()
      appendSessionLog({
        id: activeSession.id,
        startedAt: activeSession.startedAt,
        completedAt: finishedAt,
        dateKey: getLocalDateKey(finishedAt),
        totalActiveHoldMs,
        lessons: updatedRecords,
      })

      void syncCompletedSessionToBackend(
        activeSession.startedAt,
        finishedAt,
        updatedRecords
      )

      const completedCount = updatedRecords.filter(
        (rec) => rec.status === 'complete'
      ).length
      setLastSessionReport({
        completedAt: finishedAt,
        totalActiveHoldMs,
        completedCount,
        totalCount: updatedRecords.length,
        lessons: updatedRecords,
      })
      setSessionNotice(
        `Session saved: ${completedCount} of ${updatedRecords.length} ${
          updatedRecords.length === 1 ? 'lesson' : 'lessons'
        } completed (${formatSeconds(totalActiveHoldMs)} active hold).`
      )
      resetLessonTracking(null, null)
      setActiveSession(null)
    },
    [activeLesson, activeSession, currentPackItem, lessonResults, resetLessonTracking]
  )

  const finalizeRef = useRef(finalizeCurrentLesson)
  useEffect(() => {
    finalizeRef.current = finalizeCurrentLesson
  }, [finalizeCurrentLesson])

  // Countdown timer for current lesson in the session pack
  useEffect(() => {
    if (!activeSession || !currentPackItem) return undefined

    const durationMs = currentPackItem.durationSeconds * 1000
    const timer = window.setInterval(() => {
      const startMs = lessonStartTimeRef.current ?? Date.now()
      const elapsed = Date.now() - startMs
      const remaining = Math.max(0, durationMs - elapsed)
      setLessonRemainingMs(remaining)

      if (remaining === 0) {
        window.clearInterval(timer)
        finalizeRef.current(false)
      }
    }, 100)

    return () => window.clearInterval(timer)
  }, [activeSession, currentPackItem])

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
      const { angle, targetAngle, proximity, isOnTarget, feedback } =
        evaluateStretchFrame(activeLesson, landmarks)

      const stats = sessionStatsRef.current

      // Count active hold time whenever key joints are tracked and moving into the stretch
      if (landmarks && angle !== null && (proximity >= 15 || isOnTarget)) {
        stats.totalHoldMs += deltaMs
      }

      // Count dedicated on-target hold time when within target angle tolerance
      if (landmarks && angle !== null && isOnTarget) {
        stats.onTargetHoldMs += deltaMs
      }

      stats.peakProximity = Math.max(stats.peakProximity, proximity)
      stats.latestAngle = angle
      stats.latestProximity = proximity
      stats.latestIsOnTarget = isOnTarget
      stats.latestFeedback = feedback

      setLiveStatus({
        angle,
        targetAngle,
        proximity,
        isOnTarget,
        feedback,
        totalHoldMs: stats.totalHoldMs,
        onTargetHoldMs: stats.onTargetHoldMs,
      })
    },
    [activeLesson]
  )

  const addLessonToPack = (lessonId) => {
    if (activeSession) return
    const lesson = STRETCH_LESSONS.find((item) => item.id === lessonId)
    if (!lesson) return

    setSessionPack((prev) => {
      if (prev.length >= MAX_SESSION_PACK_SIZE) return prev
      return [...prev, createPackItem(lesson, 30)]
    })
    setSessionNotice('')
  }

  const removePackItem = (packItemId) => {
    if (activeSession) return
    setSessionPack((prev) => prev.filter((item) => item.packItemId !== packItemId))
  }

  const updatePackItemDuration = (packItemId, nextDuration) => {
    if (activeSession) return
    const parsed = Number(nextDuration)
    if (!PACK_DURATION_OPTIONS.includes(parsed)) return
    setSessionPack((prev) =>
      prev.map((item) =>
        item.packItemId === packItemId ? { ...item, durationSeconds: parsed } : item
      )
    )
  }

  const handlePackDrop = (event) => {
    event.preventDefault()
    setIsDragOverPack(false)
    if (activeSession) return
    const lessonId = event.dataTransfer.getData('text/plain')
    if (lessonId) {
      addLessonToPack(lessonId)
    }
  }

  const handleStartSession = () => {
    if (activeSession || sessionPack.length === 0) return
    setSessionNotice('')
    setLastSessionReport(null)
    const firstItem = sessionPack[0]
    const firstLesson =
      STRETCH_LESSONS.find((l) => l.id === firstItem?.lessonId) || null
    resetLessonTracking(firstLesson, firstItem)
    setActiveSession({
      id: `session-${Date.now()}`,
      startedAt: new Date().toISOString(),
      items: sessionPack,
      currentIndex: 0,
      completedRecords: [],
    })
  }

  const handleNextOrDone = () => {
    if (!activeSession) return
    finalizeCurrentLesson(false)
  }

  const handleEndSessionEarly = () => {
    if (!activeSession) return
    finalizeCurrentLesson(true)
  }

  return (
    <main
      className={`home-container ${
        activeLesson ? 'home-container--active' : ''
      } ${activeLesson && liveStatus.isOnTarget ? 'home-container--on-target' : ''}`}
    >
      {/* Left Arrow to Clubs */}
      <Link
        to="/clubs"
        className="home-nav-arrow left-arrow"
        aria-label="Go to Clubs"
        title="Clubs"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>
      {/* Right Arrow to Profile */}
      <Link
        to="/profile"
        className="home-nav-arrow right-arrow"
        aria-label="Go to Profile"
        title="Profile"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </Link>

      {/* Left Column: Stretch Lessons & Session Pack Builder */}
      <aside className="home-sidebar left-sidebar">
        <div className="sidebar-section-header">
          <h2>Lessons</h2>
          <span className="sidebar-hint">Drag or + to pack</span>
        </div>

        <div className="lesson-list">
          {STRETCH_LESSONS.map((lesson) => {
            const isCurrent = activeLesson?.id === lesson.id
            const saved = lessonResults[lesson.id]

            return (
              <div
                key={lesson.id}
                className={`lesson-card ${isCurrent ? 'is-active' : ''}`}
                draggable={!activeSession}
                onDragStart={(event) => {
                  event.dataTransfer.setData('text/plain', lesson.id)
                  event.dataTransfer.effectAllowed = 'copy'
                }}
              >
                <img
                  src={lesson.image}
                  alt={lesson.title}
                  className="lesson-card-thumb"
                />
                <div className="lesson-card-label">
                  <strong>{lesson.title}</strong>
                  {isCurrent ? (
                    <span className="lesson-card-live">
                      Angle:{' '}
                      {liveStatus.angle !== null ? `${liveStatus.angle}°` : '—'} •
                      Hold: {formatSeconds(liveStatus.totalHoldMs)}
                    </span>
                  ) : (
                    <span>
                      {saved
                        ? `${saved.completionPct}% • Hold ${formatSeconds(saved.totalHoldMs)}`
                        : `Target ${lesson.targetAngle}°`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="lesson-add-btn"
                  disabled={
                    Boolean(activeSession) ||
                    sessionPack.length >= MAX_SESSION_PACK_SIZE
                  }
                  onClick={() => addLessonToPack(lesson.id)}
                  aria-label={`Add ${lesson.title} to session pack`}
                  title={
                    sessionPack.length >= MAX_SESSION_PACK_SIZE
                      ? 'Session pack is full (5 max)'
                      : `Add ${lesson.title} to pack`
                  }
                >
                  +
                </button>
              </div>
            )
          })}
        </div>

        <div
          className={`session-pack-box ${isDragOverPack ? 'is-drag-over' : ''}`}
          onDragOver={(event) => {
            if (activeSession) return
            event.preventDefault()
            setIsDragOverPack(true)
          }}
          onDragLeave={() => setIsDragOverPack(false)}
          onDrop={handlePackDrop}
        >
          <div className="sidebar-section-header">
            <h3>
              Session Pack ({sessionPack.length}/{MAX_SESSION_PACK_SIZE})
            </h3>
            {!activeSession && sessionPack.length > 0 && (
              <button
                type="button"
                className="pack-clear-btn"
                onClick={() => setSessionPack([])}
              >
                Clear
              </button>
            )}
          </div>

          {sessionPack.length === 0 ? (
            <p className="pack-empty-hint">
              Drag up to 5 lessons here or click + to build your session.
            </p>
          ) : (
            <div className="pack-item-list">
              {sessionPack.map((item, index) => {
                const lesson = STRETCH_LESSONS.find((l) => l.id === item.lessonId)
                if (!lesson) return null
                const isRunningThis =
                  activeSession && activeSession.currentIndex === index
                const isDoneThis =
                  activeSession && index < activeSession.currentIndex

                return (
                  <div
                    key={item.packItemId}
                    className={`pack-item ${isRunningThis ? 'is-running' : ''} ${
                      isDoneThis ? 'is-done' : ''
                    }`}
                  >
                    <span className="pack-item-order">{index + 1}.</span>
                    <span className="pack-item-title">{lesson.title}</span>
                    <select
                      className="pack-duration-select"
                      aria-label={`Duration for ${lesson.title} slot ${index + 1}`}
                      value={item.durationSeconds}
                      disabled={Boolean(activeSession)}
                      onChange={(event) =>
                        updatePackItemDuration(item.packItemId, event.target.value)
                      }
                    >
                      {PACK_DURATION_OPTIONS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}s
                        </option>
                      ))}
                    </select>
                    {!activeSession && (
                      <button
                        type="button"
                        className="pack-remove-btn"
                        aria-label={`Remove ${lesson.title} from pack`}
                        onClick={() => removePackItem(item.packItemId)}
                      >
                        ×
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {!activeSession ? (
            <button
              type="button"
              className="start-session-btn"
              disabled={sessionPack.length === 0}
              onClick={handleStartSession}
            >
              Start Session ({sessionPack.length})
            </button>
          ) : (
            <button
              type="button"
              className="end-session-btn"
              onClick={handleEndSessionEarly}
            >
              End Session Early
            </button>
          )}
        </div>
      </aside>

      {/* Center Column: Camera + Bottom-Left Stretch Card */}
      <section className="home-center">
        <div className="camera-placeholder">
          {!activeSession && lastSessionReport ? (
            <div className="session-report-card" role="region" aria-label="Session report">
              <div className="session-report-header">
                <div>
                  <h2>Session Report</h2>
                  <p>
                    {lastSessionReport.completedCount} of {lastSessionReport.totalCount}{' '}
                    {lastSessionReport.totalCount === 1 ? 'lesson' : 'lessons'} completed ·{' '}
                    {formatSeconds(lastSessionReport.totalActiveHoldMs)} active hold
                  </p>
                </div>
                <button
                  type="button"
                  className="session-report-dismiss-btn"
                  onClick={() => setLastSessionReport(null)}
                >
                  Back to Camera
                </button>
              </div>

              <div className="session-report-list">
                {lastSessionReport.lessons.map((rec, index) => (
                  <article className="session-report-item" key={`${rec.id}-${index}`}>
                    <div className="session-report-item-top">
                      <strong>
                        {index + 1}. {rec.title}
                      </strong>
                      <span
                        className={`session-report-badge ${
                          rec.status === 'complete' ? 'is-complete' : 'is-incomplete'
                        }`}
                      >
                        {rec.status === 'complete' ? 'Complete' : 'Incomplete'}
                      </span>
                    </div>
                    <div className="session-report-metrics">
                      <span>Score: <strong>{rec.completionPct}%</strong></span>
                      <span>Peak proximity: <strong>{Math.round(rec.peakProximity)}%</strong></span>
                      <span>
                        On-target: <strong>{formatSeconds(rec.onTargetHoldMs)}</strong> / {rec.targetHoldSeconds}s
                      </span>
                      <span>Active hold: <strong>{formatSeconds(rec.totalHoldMs)}</strong></span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <CameraFeed onResults={handlePoseResults} isActive={Boolean(activeSession)} />
          )}
        </div>

        {activeLesson && currentPackItem && (
          <div className="lesson-guide-card">
            <img src={activeLesson.image} alt={activeLesson.title} />

            <div className="lesson-guide-info">
              <div className="lesson-guide-top">
                <strong>
                  {activeLesson.title} ({activeSession.currentIndex + 1}/
                  {activeSession.items.length})
                </strong>
                <span className="countdown-pill">
                  {formatCountdown(lessonRemainingMs)} left
                </span>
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
                <span>
                  Joint angle:{' '}
                  <strong>
                    {liveStatus.angle !== null ? `${liveStatus.angle}°` : '—'}
                  </strong>{' '}
                  / {liveStatus.targetAngle}°
                </span>
                <span>
                  Active hold: <strong>{formatSeconds(liveStatus.totalHoldMs)}</strong>
                </span>
                <span>
                  On-target: <strong>{formatSeconds(liveStatus.onTargetHoldMs)}</strong>
                </span>
              </div>

              <div className="lesson-guide-actions">
                <button
                  type="button"
                  className="finish-lesson-btn"
                  onClick={handleNextOrDone}
                >
                  {activeSession.currentIndex < activeSession.items.length - 1
                    ? 'Next Lesson →'
                    : 'Finish Session'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Right Column: Live Progress & Saved Lesson Results */}
      <aside className="home-sidebar right-sidebar">
        <h2>Progress</h2>

        {sessionNotice && (
          <p className="session-notice" role="status">
            {sessionNotice}
          </p>
        )}

        {activeLesson && currentPackItem && (
          <div className="live-progress-panel">
            <div className="live-progress-header">
              <strong>Live Tracking</strong>
              <span className="live-badge">LIVE</span>
            </div>
            <div className="live-metric-grid">
              <div>
                <span>Joint angle</span>
                <strong>
                  {liveStatus.angle !== null ? `${liveStatus.angle}°` : '—'}
                </strong>
                <small>Target {liveStatus.targetAngle}°</small>
              </div>
              <div>
                <span>Active hold</span>
                <strong>{formatSeconds(liveStatus.totalHoldMs)}</strong>
                <small>{formatSeconds(liveStatus.onTargetHoldMs)} on-target</small>
              </div>
              <div>
                <span>Proximity</span>
                <strong>{liveStatus.proximity}%</strong>
                <small>{liveStatus.isOnTarget ? 'On target' : 'Adjusting'}</small>
              </div>
              <div>
                <span>Time left</span>
                <strong>{formatCountdown(lessonRemainingMs)}</strong>
                <small>of {currentPackItem.durationSeconds}s</small>
              </div>
            </div>
          </div>
        )}

        <div className="progress-summary-list">
          {STRETCH_LESSONS.map((lesson) => {
            const isActive = activeLesson?.id === lesson.id
            const result = lessonResults[lesson.id]
            const liveFillPct = Math.min(
              100,
              Math.round((liveStatus.onTargetHoldMs / 10_000) * 100)
            )
            const savedFillPct = result
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    Math.round(
                      result.onTargetHoldMs != null
                        ? (result.onTargetHoldMs / 10_000) * 100
                        : result.completionPct || 0
                    )
                  )
                )
              : 0
            const fillPct = isActive ? liveFillPct : savedFillPct
            const statusLabel =
              result?.status === 'complete'
                ? 'Complete'
                : result?.status === 'almost-complete'
                  ? 'Almost complete'
                  : 'Incomplete'

            return (
              <div
                key={lesson.id}
                className={`progress-item ${isActive ? 'is-live' : ''}`}
                style={{ '--progress-fill': `${fillPct}%` }}
              >
                <div className="progress-item-header">
                  <strong>{lesson.title}</strong>
                  <span>
                    {isActive
                      ? `${liveFillPct}%`
                      : result
                        ? `${result.completionPct}%`
                        : '—'}
                  </span>
                </div>

                {isActive ? (
                  <p className="progress-item-detail">
                    Angle:{' '}
                    {liveStatus.angle !== null ? `${liveStatus.angle}°` : '—'} /{' '}
                    {liveStatus.targetAngle}° • Hold:{' '}
                    {formatSeconds(liveStatus.totalHoldMs)}
                  </p>
                ) : result ? (
                  <p className="progress-item-detail">
                    {statusLabel} • Closest: {result.peakProximity}% • Hold:{' '}
                    {formatSeconds(result.totalHoldMs)}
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
