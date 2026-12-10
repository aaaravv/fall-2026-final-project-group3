import { Router } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from '../database.types.js';
import { getEasternDateKey } from '../dateUtils.js';
import { requireAuthenticatedUser } from '../authMiddleware.js';

interface SessionLessonInput {
    lessonId: string;
    holdSeconds?: number;
    completed?: boolean;
}

export function createSessionsRouter(db: Kysely<Database>, isProduction: boolean): Router {
    const router = Router();

    router.get('/', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;
            const sessions = await db
                .selectFrom('stretch_sessions')
                .select(['id', 'title', 'started_at', 'ended_at'])
                .where('user_id', '=', user.id)
                .orderBy('ended_at', 'desc')
                .limit(50)
                .execute();

            if (sessions.length === 0) {
                res.status(200).json({ sessions: [] });
                return;
            }

            const sessionIds = sessions.map((s) => s.id);
            const lessons = await db
                .selectFrom('session_lessons')
                .select(['session_id', 'lesson_id', 'position', 'hold_seconds', 'completed'])
                .where('session_id', 'in', sessionIds)
                .orderBy('position', 'asc')
                .execute();

            const lessonsBySession = new Map<string, typeof lessons>();
            for (const lesson of lessons) {
                const list = lessonsBySession.get(lesson.session_id) ?? [];
                list.push(lesson);
                lessonsBySession.set(lesson.session_id, list);
            }

            res.status(200).json({
                sessions: sessions.map((s) => ({
                    id: s.id,
                    title: s.title,
                    startedAt: s.started_at,
                    endedAt: s.ended_at,
                    lessons: (lessonsBySession.get(s.id) ?? []).map((l) => ({
                        lessonId: l.lesson_id,
                        position: l.position,
                        holdSeconds: l.hold_seconds,
                        completed: l.completed
                    }))
                }))
            });
        } catch (error) {
            next(error);
        }
    });

    router.post('/', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;
            const body = req.body as {
                startedAt?: unknown;
                endedAt?: unknown;
                lessons?: unknown;
            } | undefined;

            if (!Array.isArray(body?.lessons) || body.lessons.length === 0) {
                res.status(400).json({ error: 'At least one lesson is required.' });
                return;
            }

            const parsedLessons: SessionLessonInput[] = [];
            for (const item of body.lessons) {
                if (typeof item !== 'object' || item === null || typeof (item as SessionLessonInput).lessonId !== 'string') {
                    res.status(400).json({ error: 'Each lesson must include a valid lessonId.' });
                    return;
                }
                const entry = item as SessionLessonInput;
                const holdSeconds =
                    typeof entry.holdSeconds === 'number' && Number.isFinite(entry.holdSeconds) && entry.holdSeconds >= 0
                        ? Math.round(entry.holdSeconds)
                        : 0;
                parsedLessons.push({
                    lessonId: entry.lessonId.trim(),
                    holdSeconds,
                    completed: entry.completed !== false
                });
            }

            const startedAt =
                typeof body.startedAt === 'string' && !Number.isNaN(Date.parse(body.startedAt))
                    ? new Date(body.startedAt)
                    : new Date();
            const endedAt =
                typeof body.endedAt === 'string' && !Number.isNaN(Date.parse(body.endedAt))
                    ? new Date(body.endedAt)
                    : new Date();

            const datePrefix = getEasternDateKey(endedAt);

            const created = await db.transaction().execute(async (trx) => {
                const inserted = await trx
                    .insertInto('stretch_sessions')
                    .values({
                        user_id: user.id,
                        title: datePrefix,
                        started_at: startedAt,
                        ended_at: endedAt
                    })
                    .returning(['id', 'started_at', 'ended_at'])
                    .executeTakeFirstOrThrow();

                const title = `${datePrefix} #${inserted.id}`;
                await trx
                    .updateTable('stretch_sessions')
                    .set({ title })
                    .where('id', '=', inserted.id)
                    .execute();

                await trx
                    .insertInto('session_lessons')
                    .values(
                        parsedLessons.map((lesson, index) => ({
                            session_id: inserted.id,
                            lesson_id: lesson.lessonId,
                            position: index,
                            hold_seconds: lesson.holdSeconds ?? 0,
                            completed: lesson.completed ?? true
                        }))
                    )
                    .execute();

                return {
                    id: inserted.id,
                    title,
                    startedAt: inserted.started_at,
                    endedAt: inserted.ended_at
                };
            });

            res.status(201).json({ session: created });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
