import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('bookings', (table) => {
    table.text('attendee_name').nullable();
    table.text('attendee_email').nullable();
    table.text('attendee_phone').nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('bookings', (table) => {
    table.dropColumn('attendee_phone');
    table.dropColumn('attendee_email');
    table.dropColumn('attendee_name');
  });
}
