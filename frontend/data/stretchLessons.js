export const STRETCH_LESSONS = [
    {
        id: 'hamstring-reach',
        title: 'Hamstring Reach',
        cue: 'Sit tall with legs straight, then reach forward toward your foot.',
        image: '/stretches/hamstring-reach.png',
        // Shoulder (12) -> Hip (24) -> Knee (26)
        landmarks: [12, 24, 26],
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
        // Shoulder (12) -> Hip (24) -> Knee (26)
        landmarks: [12, 24, 26],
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
        // Hip (12) -> Shoulder (12) or Shoulder (12) -> Elbow (14) -> Wrist (16)
        landmarks: [12, 14, 16],
        startAngle: 90,
        targetAngle: 170,
        toleranceDeg: 15,
        targetHoldSeconds: 15,
    },
    ]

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

    export function evaluateStretchFrame(lesson, poseLandmarks) {
    if (!lesson || !poseLandmarks?.length) {
        return {
        proximity: 0,
        isOnTarget: false,
        feedback: 'Step into frame so your pose can be tracked.',
        }
    }

    const [iA, iB, iC] = lesson.landmarks
    const angle = getAngleDeg(poseLandmarks[iA], poseLandmarks[iB], poseLandmarks[iC])

    if (angle === null) {
        return {
        proximity: 0,
        isOnTarget: false,
        feedback: 'Adjust camera angle so all key joints are visible.',
        }
    }

    const totalSpan = Math.abs(lesson.targetAngle - lesson.startAngle) || 1
    const progressMade = Math.abs(angle - lesson.startAngle)
    const proximity = Math.round(Math.min(100, Math.max(0, (progressMade / totalSpan) * 100)))

    const diffFromTarget = Math.abs(angle - lesson.targetAngle)
    const isOnTarget = diffFromTarget <= lesson.toleranceDeg

    let feedback = 'Ease into the stretch toward the guide below.'
    if (isOnTarget) {
        feedback = 'On target — hold that position!'
    } else if (proximity >= 70) {
        feedback = 'Almost there — push slightly deeper into the stretch.'
    } else if (proximity >= 25) {
        feedback = 'Good progress — keep moving toward the target pose.'
    }

    return { proximity, isOnTarget, feedback }
    }