import { sql, type Kysely } from 'kysely';
import type { Database } from '../src/database.types.js';

export async function up(db: Kysely<Database>): Promise<void> {
    await db.schema
        .createTable('clubs')
        .addColumn('id', 'bigint', (col) => col.generatedAlwaysAsIdentity().primaryKey())
        .addColumn('name', 'text', (col) => col.notNull())
        .addUniqueConstraint('clubs_name_unique', ['name'])
        .addColumn('creator_user_id', 'bigint', (col) =>
            col.references('users.id').onDelete('set null')
        )
        .addColumn('password_hash', 'text')
        .addColumn('background_image', 'text')
        .addColumn('is_admin_club', 'boolean', (col) => col.notNull().defaultTo(false))
        .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .execute();

    await db.schema
        .createTable('club_members')
        .addColumn('club_id', 'bigint', (col) =>
            col.notNull().references('clubs.id').onDelete('cascade')
        )
        .addColumn('user_id', 'bigint', (col) =>
            col.notNull().references('users.id').onDelete('cascade')
        )
        .addColumn('joined_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
        .addPrimaryKeyConstraint('club_members_pk', ['club_id', 'user_id'])
        .execute();
}

export async function down(db: Kysely<Database>): Promise<void> {
    await db.schema.dropTable('club_members').ifExists().execute();
    await db.schema.dropTable('clubs').ifExists().execute();
}
