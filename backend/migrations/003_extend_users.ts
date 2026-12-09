import { sql, type Kysely } from 'kysely';
import type { Database } from '../src/database.types.js';

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .alterTable('users')
        .addColumn('username', 'text')
        .addColumn('avatar_id', 'text')
        .addColumn('total_minutes', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('streak_days', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('last_active_date', 'date')
        .execute();

    await db.schema
        .createIndex('users_username_unique')
        .on('users')
        .column('username')
        .unique()
        .where(sql`username`, 'is not', null)
        .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropIndex('users_username_unique').ifExists().execute();
    await db.schema
        .alterTable('users')
        .dropColumn('username')
        .dropColumn('avatar_id')
        .dropColumn('total_minutes')
        .dropColumn('streak_days')
        .dropColumn('last_active_date')
        .execute();
}
