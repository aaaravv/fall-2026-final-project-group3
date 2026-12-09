import { Router } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from '../database.types.js';

type SortMetric = 'streakDays' | 'totalMinutes';

const SORT_COLUMN: Record<SortMetric, 'streak_days' | 'total_minutes'> = {
    streakDays: 'streak_days',
    totalMinutes: 'total_minutes'
};

export function createLeaderboardRouter(db: Kysely<Database>): Router {
    const router = Router();

    router.get('/', async (req, res, next) => {
        try {
            const rawSort = req.query.sort;
            const sortMetric: SortMetric =
                rawSort === 'totalMinutes' ? rawSort : 'streakDays';
            const orderColumn = SORT_COLUMN[sortMetric];

            const rows = await db
                .selectFrom('users')
                .select([
                    'id',
                    'first_name',
                    'avatar_id',
                    'streak_days',
                    'total_minutes'
                ])
                .orderBy(orderColumn, 'desc')
                .limit(50)
                .execute();

            res.json({
                leaderboard: rows.map((row, idx) => ({
                    rank: idx + 1,
                    userId: row.id,
                    name: row.first_name ?? 'Member',
                    avatarId: row.avatar_id,
                    streakDays: row.streak_days,
                    totalMinutes: row.total_minutes
                }))
            });
        } catch (error) {
            next(error);
        }
    });

    router.get('/clubs/:clubId', async (req, res, next) => {
        try {
            const club = await db
                .selectFrom('clubs')
                .select(['id', 'name'])
                .where('id', '=', req.params.clubId)
                .executeTakeFirst();

            if (!club) {
                res.status(404).json({ error: 'Club not found.' });
                return;
            }

            const rows = await db
                .selectFrom('club_members')
                .innerJoin('users', 'users.id', 'club_members.user_id')
                .select([
                    'users.id',
                    'users.first_name',
                    'users.avatar_id',
                    'users.streak_days',
                    'users.total_minutes'
                ])
                .where('club_members.club_id', '=', club.id)
                .orderBy('users.streak_days', 'desc')
                .execute();

            res.json({
                clubId: club.id,
                clubName: club.name,
                leaderboard: rows.map((row, idx) => ({
                    rank: idx + 1,
                    userId: row.id,
                    name: row.first_name ?? 'Member',
                    avatarId: row.avatar_id,
                    streakDays: row.streak_days,
                    totalMinutes: row.total_minutes
                }))
            });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
