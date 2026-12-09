import { Router } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from '../database.types.js';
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

            const [completions, unlocks] = await Promise.all([
                db
                    .selectFrom('lesson_completions')
                    .select(['id', 'lesson_id', 'hold_seconds', 'completed_at'])
                    .where('user_id', '=', user.id)
                    .orderBy('completed_at', 'desc')
                    .execute(),
                db
                    .selectFrom('user_unlocks')
                    .select(['stretch_id', 'unlocked_at'])
                    .where('user_id', '=', user.id)
                    .execute()
            ]);

            res.json({
                completions: completions.map((c) => ({
                    id: c.id,
                    lessonId: c.lesson_id,
                    holdSeconds: c.hold_seconds,
                    completedAt: c.completed_at
                })),
                unlockedStretches: unlocks.map((u) => ({
                    stretchId: u.stretch_id,
                    unlockedAt: u.unlocked_at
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

            const todayUtc = new Date().toISOString().slice(0, 10);
            const addedMinutes = Math.max(1, Math.round(holdSeconds / 60));
            const nextTotalMinutes = user.totalMinutes + addedMinutes;
            const nextStreakDays = computeNextStreak(user.lastActiveDate, user.streakDays, todayUtc);
            const mobilityLevel = user.stretchability ?? 1;

            const result = await db.transaction().execute(async (trx) => {
                const completion = await trx
                    .insertInto('lesson_completions')
                    .values({
                        user_id: user.id,
                        lesson_id: lessonId,
                        hold_seconds: holdSeconds
                    })
                    .returning(['id', 'lesson_id', 'hold_seconds', 'completed_at'])
                    .executeTakeFirstOrThrow();

                await trx
                    .updateTable('users')
                    .set({
                        total_minutes: nextTotalMinutes,
                        streak_days: nextStreakDays,
                        last_active_date: todayUtc
                    })
                    .where('id', '=', user.id)
                    .execute();

                const existingUnlocks = await trx
                    .selectFrom('user_unlocks')
                    .select('stretch_id')
                    .where('user_id', '=', user.id)
                    .execute();

                const alreadyUnlocked = existingUnlocks.map((u) => u.stretch_id);
                const { newlyUnlocked } = evaluateProgress(
                    nextTotalMinutes,
                    nextStreakDays,
                    mobilityLevel,
                    alreadyUnlocked
                );

                if (newlyUnlocked.length > 0) {
                    await trx
                        .insertInto('user_unlocks')
                        .values(
                            newlyUnlocked.map((stretch) => ({
                                user_id: user.id,
                                stretch_id: stretch.id
                            }))
                        )
                        .onConflict((oc) => oc.columns(['user_id', 'stretch_id']).doNothing())
                        .execute();
                }

                return { completion, newlyUnlocked };
            });

            res.status(201).json({
                completion: {
                    id: result.completion.id,
                    lessonId: result.completion.lesson_id,
                    holdSeconds: result.completion.hold_seconds,
                    completedAt: result.completion.completed_at
                },
                stats: {
                    totalMinutes: nextTotalMinutes,
                    streakDays: nextStreakDays,
                    lastActiveDate: todayUtc
                },
                newlyUnlocked: result.newlyUnlocked
            });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
