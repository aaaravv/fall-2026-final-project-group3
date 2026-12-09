import { sql, type Kysely } from 'kysely';
import type { Database } from '../src/database.types.js';

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .createTable('lesson_completions')
        .addColumn('id', 'bigint', (col) => col.generatedAlwaysAsIdentity().primaryKey())
        .addColumn('user_id', 'bigint', (col) =>
            col.notNull().references('users.id').onDelete('cascade')
        )
        .addColumn('lesson_id', 'text', (col) => col.notNull())
        .addColumn('hold_seconds', 'integer', (col) => col.notNull().defaultTo(0))
        .addColumn('completed_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .execute();

    await db.schema
        .createIndex('lesson_completions_user_id_idx')
        .on('lesson_completions')
        .columns(['user_id', 'lesson_id'])
        .execute();

    await db.schema
        .createTable('user_unlocks')
        .addColumn('user_id', 'bigint', (col) =>
            col.notNull().references('users.id').onDelete('cascade')
        )
        .addColumn('stretch_id', 'text', (col) => col.notNull())
        .addColumn('unlocked_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .addPrimaryKeyConstraint('user_unlocks_pk', ['user_id', 'stretch_id'])
        .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropTable('user_unlocks').ifExists().execute();
    await db.schema.dropTable('lesson_completions').ifExists().execute();
}
