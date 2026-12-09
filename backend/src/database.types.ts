import type { ColumnType, Generated } from 'kysely';

export interface Database {
    users: {
        id: Generated<string>;
        google_sub: string;
        email: string;
        first_name: string | null;
        stretchability: number | null;
        username: string | null;
        avatar_id: string | null;
        total_minutes: ColumnType<number, number | undefined, number>;
        streak_days: ColumnType<number, number | undefined, number>;
        last_active_date: string | null;
        created_at: Generated<Date>;
    };
    sessions: {
        id: Generated<string>;
        user_id: string;
        token_hash: string;
        expires_at: Date;
        created_at: Generated<Date>;
    };
    lesson_completions: {
        id: Generated<string>;
        user_id: string;
        lesson_id: string;
        hold_seconds: number;
        completed_at: Generated<Date>;
    };
    user_unlocks: {
        user_id: string;
        stretch_id: string;
        unlocked_at: Generated<Date>;
    };
    clubs: {
        id: Generated<string>;
        name: string;
        creator_user_id: string | null;
        password_hash: string | null;
        background_image: string | null;
        is_admin_club: ColumnType<boolean, boolean | undefined, boolean>;
        created_at: Generated<Date>;
    };
    club_members: {
        club_id: string;
        user_id: string;
        joined_at: Generated<Date>;
    };
}
