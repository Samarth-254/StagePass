import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      event_code VARCHAR(30) NOT NULL UNIQUE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category VARCHAR(30) NOT NULL CHECK (category IN ('concert', 'conference', 'sports', 'theatre')),
      date_time TIMESTAMPTZ NOT NULL,
      ticket_price NUMERIC(10, 2) NOT NULL CHECK (ticket_price >= 0),
      total_seats INTEGER NOT NULL CHECK (total_seats >= 1),
      seats_available INTEGER NOT NULL,
      deleted_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT events_seats_available_range CHECK (seats_available >= 0 AND seats_available <= total_seats)
    );
  `);

  await knex.schema.alterTable('events', (table) => {
    table.index(['date_time'], 'idx_events_date_time');
    table.index(['category'], 'idx_events_category');
    table.index(['ticket_price'], 'idx_events_ticket_price');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('events');
}
