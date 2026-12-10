import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Kysely } from 'kysely';
import type { Database } from './database.types.js';

export const SESSION_COOKIE_NAME = 'stretchmaster_session';

export interface AuthenticatedUser {
    id: string;
    email: string;
    firstName: string | null;
    avatarId: string | null;
    totalMinutes: number;
    streakDays: number;
    lastActiveDate: string | null;
}

export function getSessionToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice('Bearer '.length).trim();
        if (bearerToken) {
            return bearerToken;
        }
    }

    const cookieHeader = request.headers.cookie;
    if (!cookieHeader) {
        return null;
    }

    const sessionCookie = cookieHeader
        .split(';')
        .map((cookie) => cookie.trim())
        .find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`));

    return sessionCookie?.slice(SESSION_COOKIE_NAME.length + 1) || null;
}

export function clearSessionCookie(res: Response, isProduction: boolean): void {
    res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
        path: '/'
    });
}

export async function requireAuthenticatedUser(
    db: Kysely<Database>,
    req: Request,
    res: Response,
    isProduction: boolean
): Promise<AuthenticatedUser | null> {
    const sessionToken = getSessionToken(req);
    if (!sessionToken) {
        res.status(401).json({ error: 'Authentication required.' });
        return null;
    }

    const tokenHash = createHash('sha256').update(sessionToken).digest('hex');
    const row = await db
        .selectFrom('auth_sessions')
        .innerJoin('users', 'users.id', 'auth_sessions.user_id')
        .select([
            'users.id',
            'users.email',
            'users.first_name',
            'users.avatar_id',
            'users.total_minutes',
            'users.streak_days',
            'users.last_active_date'
        ])
        .where('auth_sessions.token_hash', '=', tokenHash)
        .where('auth_sessions.expires_at', '>', new Date())
        .executeTakeFirst();

    if (!row) {
        clearSessionCookie(res, isProduction);
        res.status(401).json({ error: 'Your sign-in session expired. Please sign in again.' });
        return null;
    }

    return {
        id: row.id,
        email: row.email,
        firstName: row.first_name,
        avatarId: row.avatar_id,
        totalMinutes: row.total_minutes,
        streakDays: row.streak_days,
        lastActiveDate: row.last_active_date
    };
}
