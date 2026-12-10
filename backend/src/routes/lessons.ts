import { Router } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from '../database.types.js';
import { getEasternDateKey } from '../dateUtils.js';
import { requireAuthenticatedUser } from '../authMiddleware.js';
import { evaluateProgress } from '../progressHandler.js';

function computeNextStreak(lastActiveDate: string | null, currentStreak: number, todayUtc: string): number {
    if (lastActiveDate === todayUtc) {
        return Math.max(1, currentStreak);
    }
    if (!lastActiveDate) {
        return 1;
    }
    const prevMs = Date.parse(`${lastActiveDate.slice(0, 10)}T00:00:00.000Z`);
    const todayMs = Date.parse(`${todayUtc}T00:00:00.000Z`);
    const diffDays = Math.round((todayMs - prevMs) / 86_400_000);
    return diffDays === 1 ? currentStreak + 1 : 1;
}

export function createLessonsRouter(db: Kysely<Database>, isProduction: boolean): Router {
    const router = Router();

    router.get('/progress', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const completions = await db
                .selectFrom('session_lessons')
                .innerJoin('stretch_sessions', 'stretch_sessions.id', 'session_lessons.session_id')
                .select([
                    'session_lessons.id',
                    'session_lessons.lesson_id',
                    'session_lessons.hold_seconds',
                    'stretch_sessions.ended_at as completed_at'
                ])
                .where('stretch_sessions.user_id', '=', user.id)
                .where('session_lessons.completed', '=', true)
                .orderBy('stretch_sessions.ended_at', 'desc')
                .execute();

            const { newlyUnlocked } = evaluateProgress(user.totalMinutes, user.streakDays, 1, []);

            res.json({
                completions: completions.map((c) => ({
                    id: c.id,
                    lessonId: c.lesson_id,
                    holdSeconds: c.hold_seconds,
                    completedAt: c.completed_at
                })),
                unlockedStretches: newlyUnlocked.map((u) => ({
                    stretchId: u.id,
                    unlockedAt: null
                })),
                stats: {
                    totalMinutes: user.totalMinutes,
                    streakDays: user.streakDays,
                    lastActiveDate: user.lastActiveDate
                }
            });
        } catch (error) {
            next(error);
        }
    });

    router.post('/:lessonId/complete', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const lessonId = req.params.lessonId?.trim();
            if (!lessonId || lessonId.length > 100) {
                res.status(400).json({ error: 'A valid lessonId is required.' });
                return;
            }

            const body = req.body as { holdSeconds?: unknown } | undefined;
            const holdSeconds = body?.holdSeconds;
            if (typeof holdSeconds !== 'number' || !Number.isInteger(holdSeconds) || holdSeconds < 0 || holdSeconds > 7200) {
                res.status(400).json({ error: 'holdSeconds must be an integer between 0 and 7200.' });
                return;
            }

            const todayEst = getEasternDateKey();
            const addedMinutes = Math.max(1, Math.round(holdSeconds / 60));
            const nextTotalMinutes = user.totalMinutes + addedMinutes;
            const nextStreakDays = computeNextStreak(user.lastActiveDate, user.streakDays, todayEst);
            const mobilityLevel = 1;

            const result = await db.transaction().execute(async (trx) => {
                await trx
                    .updateTable('users')
                    .set({
                        total_minutes: nextTotalMinutes,
                        streak_days: nextStreakDays,
                        last_active_date: todayEst
                    })
                    .where('id', '=', user.id)
                    .execute();

                const { newlyUnlocked } = evaluateProgress(
                    nextTotalMinutes,
                    nextStreakDays,
                    mobilityLevel,
                    []
                );

                return {
                    completion: {
                        id: null,
                        lessonId,
                        holdSeconds,
                        completedAt: new Date()
                    },
                    newlyUnlocked
                };
            });

            res.status(201).json({
                completion: result.completion,
                stats: {
                    totalMinutes: nextTotalMinutes,
                    streakDays: nextStreakDays,
                    lastActiveDate: todayEst
                },
                newlyUnlocked: result.newlyUnlocked
            });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
