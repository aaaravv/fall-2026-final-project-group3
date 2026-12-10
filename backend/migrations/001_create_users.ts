import { sql, type Kysely } from 'kysely';
import type { Database } from '../src/database.types.js';

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .createTable('users')
        .addColumn('id', 'bigint', (column) =>
            column.generatedAlwaysAsIdentity().primaryKey()
        )
        .addColumn('google_sub', 'text', (column) => column.notNull())
        .addUniqueConstraint('users_google_sub_unique', ['google_sub'])
        .addColumn('email', 'text', (column) => column.notNull())
        .addColumn('first_name', 'text')
        .addColumn('avatar_id', 'text')
        .addColumn('total_minutes', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('streak_days', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('last_active_date', 'date')
        .addColumn('created_at', 'timestamptz', (column) =>
            column.notNull().defaultTo(sql`now()`)
        )
        .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropTable('users').ifExists().execute();
}
