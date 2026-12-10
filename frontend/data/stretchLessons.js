export const STRETCH_LESSONS = [
  {
    id: 'hamstring-reach',
    title: 'Hamstring Reach',
    cue: 'Sit tall with legs straight, then reach forward toward your foot.',
    image: '/stretches/hamstring-reach.png',
    // Shoulder -> Hip -> Knee (right side, with left-side fallback)
    landmarks: [12, 24, 26],
    altLandmarks: [11, 23, 25],
    startAngle: 95,
    targetAngle: 45,
    toleranceDeg: 14,
    targetHoldSeconds: 20,
  },
  {
    id: 'touch-toes',
    title: 'Toe Touches',
    cue: 'Keep your legs straight and reach down toward your toes.',
    image: '/stretches/toe-touches.png',
    // Shoulder -> Hip -> Knee (right side, with left-side fallback)
    landmarks: [12, 24, 26],
    altLandmarks: [11, 23, 25],
    startAngle: 170,
    targetAngle: 75,
    toleranceDeg: 15,
    targetHoldSeconds: 20,
  },
  {
    id: 'shoulder-opener',
    title: 'Arm Reach',
    cue: 'Lift and extend through the shoulder and elbow.',
    image: '/stretches/arm-reach.png',
    // Shoulder -> Elbow -> Wrist (right side, with left-side fallback)
    landmarks: [12, 14, 16],
    altLandmarks: [11, 13, 15],
    startAngle: 90,
    targetAngle: 170,
    toleranceDeg: 15,
    targetHoldSeconds: 15,
  },
  {
    id: 'cobra-stretch',
    title: 'Cobra Stretch',
    cue: 'Lie face down, press your palms into the mat, and lift your chest while keeping your hips grounded.',
    image: '/stretches/cobra-stretch.jpg',
    // Shoulder -> Hip -> Knee (right side, with left-side fallback)
    landmarks: [12, 24, 26],
    altLandmarks: [11, 23, 25],
    startAngle: 175,
    targetAngle: 120,
    toleranceDeg: 15,
    targetHoldSeconds: 20,
  },
  {
    id: 'low-lunge',
    title: 'Low Lunge',
    cue: 'Step one foot forward with your front knee bent at 90° and reach both arms straight overhead.',
    image: '/stretches/low-lunge.jpg',
    // Hip -> Knee -> Ankle (right side, with left-side fallback)
    landmarks: [24, 26, 28],
    altLandmarks: [23, 25, 27],
    startAngle: 170,
    targetAngle: 90,
    toleranceDeg: 15,
    targetHoldSeconds: 20,
  },
]

export const PACK_DURATION_OPTIONS = [15, 30, 45, 60, 75]
export const MAX_SESSION_PACK_SIZE = 5

export function getAngleDeg(a, b, c) {
  if (!a || !b || !c) return null
  const abx = a.x - b.x
  const aby = a.y - b.y
  const cbx = c.x - b.x
  const cby = c.y - b.y

  const dot = abx * cbx + aby * cby
  const magAB = Math.hypot(abx, aby)
  const magCB = Math.hypot(cbx, cby)
  if (magAB === 0 || magCB === 0) return null

  const cosTheta = Math.min(1, Math.max(-1, dot / (magAB * magCB)))
  return (Math.acos(cosTheta) * 180) / Math.PI
}

function getSideScore(poseLandmarks, indices) {
  if (!indices || indices.length !== 3) return -1
  const pts = indices.map((i) => poseLandmarks[i])
  if (pts.some((p) => !p)) return -1
  return pts.reduce((sum, p) => sum + (p.visibility ?? 1), 0) / 3
}

export function evaluateStretchFrame(lesson, poseLandmarks) {
  if (!lesson || !poseLandmarks?.length) {
    return {
      angle: null,
      targetAngle: lesson?.targetAngle ?? null,
      proximity: 0,
      isOnTarget: false,
      feedback: 'Step into frame so your pose can be tracked.',
    }
  }

  const primaryScore = getSideScore(poseLandmarks, lesson.landmarks)
  const altScore = getSideScore(poseLandmarks, lesson.altLandmarks)
  const chosenIndices =
    altScore > primaryScore && altScore >= 0.25
      ? lesson.altLandmarks
      : lesson.landmarks

  const [iA, iB, iC] = chosenIndices
  const ptA = poseLandmarks[iA]
  const ptB = poseLandmarks[iB]
  const ptC = poseLandmarks[iC]
  const minVisibility = Math.min(
    ptA?.visibility ?? 1,
    ptB?.visibility ?? 1,
    ptC?.visibility ?? 1
  )

  const angle = minVisibility >= 0.2 ? getAngleDeg(ptA, ptB, ptC) : null

  if (angle === null) {
    return {
      angle: null,
      targetAngle: lesson.targetAngle,
      proximity: 0,
      isOnTarget: false,
      feedback: 'Adjust camera angle so all key joints are visible.',
    }
  }

  const totalSpan = Math.abs(lesson.targetAngle - lesson.startAngle) || 1
  const progressMade = Math.abs(angle - lesson.startAngle)
  const proximity = Math.round(
    Math.min(100, Math.max(0, (progressMade / totalSpan) * 100))
  )

  const diffFromTarget = Math.abs(angle - lesson.targetAngle)
  const isOnTarget = diffFromTarget <= lesson.toleranceDeg

  let feedback = 'Ease into the stretch toward the guide.'
  if (isOnTarget) {
    feedback = 'On target — hold that position!'
  } else if (proximity >= 70) {
    feedback = 'Almost there — push slightly deeper into the stretch.'
  } else if (proximity >= 25) {
    feedback = 'Good progress — keep moving toward the target pose.'
  }

  return {
    angle: Math.round(angle),
    targetAngle: lesson.targetAngle,
    proximity,
    isOnTarget,
    feedback,
  }
}