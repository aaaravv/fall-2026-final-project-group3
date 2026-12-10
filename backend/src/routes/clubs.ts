import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from '../database.types.js';
import { requireAuthenticatedUser } from '../authMiddleware.js';

const MAX_CLUB_MEMBERS = 15;
const MAX_BACKGROUND_IMAGE_LENGTH = 2_100_000;

function hashClubPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const derived = scryptSync(password, salt, 32).toString('hex');
    return `${salt}:${derived}`;
}

function verifyClubPassword(password: string, storedHash: string): boolean {
    const [salt, keyHex] = storedHash.split(':');
    if (!salt || !keyHex) return false;
    const derived = scryptSync(password, salt, 32);
    const keyBuf = Buffer.from(keyHex, 'hex');
    return derived.length === keyBuf.length && timingSafeEqual(derived, keyBuf);
}

export function createClubsRouter(db: Kysely<Database>, isProduction: boolean): Router {
    const router = Router();

    router.get('/', async (_req, res, next) => {
        try {
            const clubs = await db
                .selectFrom('clubs')
                .leftJoin('users as creator', 'creator.id', 'clubs.creator_user_id')
                .select([
                    'clubs.id',
                    'clubs.name',
                    'clubs.creator_user_id',
                    'clubs.password_hash',
                    'clubs.background_image',
                    'clubs.is_admin_club',
                    'clubs.created_at',
                    'creator.first_name as creator_first_name'
                ])
                .orderBy('clubs.created_at', 'asc')
                .execute();

            const memberships = await db
                .selectFrom('club_members')
                .innerJoin('users', 'users.id', 'club_members.user_id')
                .select([
                    'club_members.club_id',
                    'users.id as user_id',
                    'users.first_name',
                    'users.avatar_id',
                    'users.streak_days',
                    'users.total_minutes',
                ])
                .orderBy('users.streak_days', 'desc')
                .execute();

            const membersByClub = new Map<string, typeof memberships>();
            for (const m of memberships) {
                const list = membersByClub.get(m.club_id) ?? [];
                list.push(m);
                membersByClub.set(m.club_id, list);
            }

            res.json({
                clubs: clubs.map((club) => {
                    const members = membersByClub.get(club.id) ?? [];
                    return {
                        id: club.id,
                        name: club.name,
                        creatorUserId: club.creator_user_id,
                        creatorName: club.is_admin_club
                            ? 'StretchMaster Admin'
                            : (club.creator_first_name ?? 'Member'),
                        hasPassword: Boolean(club.password_hash),
                        backgroundImage: club.background_image ?? '',
                        isAdminClub: club.is_admin_club,
                        members: members.map((m, idx) => ({
                            rank: idx + 1,
                            userId: m.user_id,
                            name: m.first_name ?? 'Member',
                            avatarId: m.avatar_id,
                            streakDays: m.streak_days,
                            totalMinutes: m.total_minutes,
                        }))
                    };
                })
            });
        } catch (error) {
            next(error);
        }
    });

    router.post('/', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const body = req.body as { name?: unknown; password?: unknown; backgroundImage?: unknown } | undefined;
            const name = typeof body?.name === 'string' ? body.name.trim() : '';
            if (name.length < 2 || name.length > 60) {
                res.status(400).json({ error: 'Club name must be between 2 and 60 characters.' });
                return;
            }

            const password = typeof body?.password === 'string' ? body.password.trim() : '';
            const passwordHash = password.length > 0 ? hashClubPassword(password) : null;
            const backgroundImage = typeof body?.backgroundImage === 'string' ? body.backgroundImage.trim() : null;

            const existing = await db
                .selectFrom('clubs')
                .select('id')
                .where('name', '=', name)
                .executeTakeFirst();

            if (existing) {
                res.status(409).json({ error: 'A club with that name already exists.' });
                return;
            }

            const club = await db.transaction().execute(async (trx) => {
                const created = await trx
                    .insertInto('clubs')
                    .values({
                        name,
                        creator_user_id: user.id,
                        password_hash: passwordHash,
                        background_image: backgroundImage,
                        is_admin_club: false
                    })
                    .returning(['id', 'name', 'creator_user_id', 'background_image', 'is_admin_club'])
                    .executeTakeFirstOrThrow();

                await trx
                    .insertInto('club_members')
                    .values({ club_id: created.id, user_id: user.id })
                    .execute();

                return created;
            });

            res.status(201).json({
                club: {
                    id: club.id,
                    name: club.name,
                    creatorUserId: club.creator_user_id,
                    hasPassword: Boolean(passwordHash),
                    backgroundImage: club.background_image ?? '',
                    isAdminClub: club.is_admin_club
                }
            });
        } catch (error) {
            next(error);
        }
    });

    router.patch('/:clubId', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const body = req.body as { name?: unknown; backgroundImage?: unknown } | undefined;
            const updates: { name?: string; background_image?: string | null } = {};

            if (body?.name !== undefined) {
                const name = typeof body.name === 'string' ? body.name.trim() : '';
                if (name.length < 2 || name.length > 60) {
                    res.status(400).json({ error: 'Club name must be between 2 and 60 characters.' });
                    return;
                }
                updates.name = name;
            }

            if (body?.backgroundImage !== undefined) {
                if (
                    typeof body.backgroundImage !== 'string' ||
                    body.backgroundImage.length > MAX_BACKGROUND_IMAGE_LENGTH
                ) {
                    res.status(400).json({ error: 'Club background image is invalid or too large.' });
                    return;
                }
                updates.background_image = body.backgroundImage || null;
            }

            if (Object.keys(updates).length === 0) {
                res.status(400).json({ error: 'A club name or background image is required.' });
                return;
            }

            const club = await db
                .selectFrom('clubs')
                .select(['id', 'creator_user_id'])
                .where('id', '=', req.params.clubId)
                .executeTakeFirst();

            if (!club) {
                res.status(404).json({ error: 'Club not found.' });
                return;
            }
            if (club.creator_user_id !== user.id) {
                res.status(403).json({ error: 'Only the club creator can update this club.' });
                return;
            }

            const updated = await db
                .updateTable('clubs')
                .set(updates)
                .where('id', '=', club.id)
                .returning(['id', 'name', 'background_image'])
                .executeTakeFirstOrThrow();

            res.json({
                club: {
                    id: updated.id,
                    name: updated.name,
                    backgroundImage: updated.background_image ?? '',
                },
            });
        } catch (error) {
            next(error);
        }
    });

    router.delete('/:clubId', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const club = await db
                .selectFrom('clubs')
                .select(['id', 'creator_user_id', 'is_admin_club'])
                .where('id', '=', req.params.clubId)
                .executeTakeFirst();

            if (!club) {
                res.status(404).json({ error: 'Club not found.' });
                return;
            }
            if (club.is_admin_club || club.creator_user_id !== user.id) {
                res.status(403).json({ error: 'Only the club creator can delete this club.' });
                return;
            }

            await db.deleteFrom('clubs').where('id', '=', club.id).execute();
            res.status(204).send();
        } catch (error) {
            next(error);
        }
    });

    router.post('/:clubId/join', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            const club = await db
                .selectFrom('clubs')
                .select(['id', 'password_hash'])
                .where('id', '=', req.params.clubId)
                .executeTakeFirst();

            if (!club) {
                res.status(404).json({ error: 'Club not found.' });
                return;
            }

            if (club.password_hash) {
                const body = req.body as { password?: unknown } | undefined;
                const password = typeof body?.password === 'string' ? body.password : '';
                if (!verifyClubPassword(password, club.password_hash)) {
                    res.status(403).json({ error: 'Incorrect club password.' });
                    return;
                }
            }

            const members = await db
                .selectFrom('club_members')
                .select('user_id')
                .where('club_id', '=', club.id)
                .execute();

            if (members.some((m) => m.user_id === user.id)) {
                res.status(200).json({ joined: true });
                return;
            }
            if (members.length >= MAX_CLUB_MEMBERS) {
                res.status(409).json({ error: `Clubs are limited to ${MAX_CLUB_MEMBERS} members.` });
                return;
            }

            await db
                .insertInto('club_members')
                .values({ club_id: club.id, user_id: user.id })
                .execute();

            res.status(201).json({ joined: true });
        } catch (error) {
            next(error);
        }
    });

    router.post('/:clubId/leave', async (req, res, next) => {
        try {
            const user = await requireAuthenticatedUser(db, req, res, isProduction);
            if (!user) return;

            await db
                .deleteFrom('club_members')
                .where('club_id', '=', req.params.clubId)
                .where('user_id', '=', user.id)
                .execute();

            res.json({ left: true });
        } catch (error) {
            next(error);
        }
    });

    return router;
}
