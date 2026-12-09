import { sql, type Kysely } from 'kysely';
import type { Database } from '../src/database.types.js';

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .createTable('stretch_sessions')
        .addColumn('id', 'bigint', (col) => col.generatedAlwaysAsIdentity().primaryKey())
        .addColumn('user_id', 'bigint', (col) =>
            col.notNull().references('users.id').onDelete('cascade')
        )
        .addColumn('title', 'text', (col) => col.notNull())
        .addColumn('started_at', 'timestamptz', (col) => col.notNull())
        .addColumn('ended_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .execute();

    await db.schema
        .createIndex('stretch_sessions_user_id_idx')
        .on('stretch_sessions')
        .column('user_id')
        .execute();

    await db.schema
        .createTable('session_lessons')
        .addColumn('id', 'bigint', (col) => col.generatedAlwaysAsIdentity().primaryKey())
        .addColumn('session_id', 'bigint', (col) =>
            col.notNull().references('stretch_sessions.id').onDelete('cascade')
        )
        .addColumn('lesson_id', 'text', (col) => col.notNull())
        .addColumn('position', 'integer', (col) => col.notNull())
        .addColumn('hold_seconds', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('completed', 'boolean', (col) => col.notNull().defaultTo(true))
        .execute();

    await db.schema
        .createIndex('session_lessons_session_id_idx')
        .on('session_lessons')
        .column('session_id')
        .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropTable('session_lessons').ifExists().execute();
    await db.schema.dropTable('stretch_sessions').ifExists().execute();
}
