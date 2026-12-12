import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS idx_events_date_time_id ON events (date_time ASC, id ASC)',
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS idx_bookings_user_booked_at_id ON bookings (user_id, booked_at DESC, id DESC)',
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS idx_bookings_user_booked_at_id');
  await knex.raw('DROP INDEX IF EXISTS idx_events_date_time_id');
}
