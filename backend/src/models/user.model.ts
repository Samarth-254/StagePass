import { Knex } from 'knex';

export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(data: CreateUserInput): Promise<UserRecord>;
  updateProfile(
    id: string,
    data: { name?: string; phone?: string | null },
  ): Promise<UserRecord | null>;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

function mapRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: new Date(row.created_at),
  };
}

/**
 * Knex-backed data access model for the users table.
 */
export class UserModel implements UserRepository {
  constructor(private readonly db: Knex) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.db<UserRow>('users')
      .where({ email: email.trim().toLowerCase() })
      .first();
    return row ? mapRow(row) : null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const row = await this.db<UserRow>('users').where({ id }).first();
    return row ? mapRow(row) : null;
  }

  async create(data: CreateUserInput): Promise<UserRecord> {
    const [row] = await this.db<UserRow>('users')
      .insert({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password_hash: data.passwordHash,
        role: data.role,
      })
      .returning('*');

    return mapRow(row);
  }

  async updateProfile(
    id: string,
    data: { name?: string; phone?: string | null },
  ): Promise<UserRecord | null> {
    const updates: Record<string, unknown> = {};
    if (data.name !== undefined) updates.name = data.name.trim();
    if (data.phone !== undefined) updates.phone = data.phone ? data.phone.trim() : null;

    if (Object.keys(updates).length === 0) {
      return this.findById(id);
    }

    const [row] = await this.db<UserRow>('users')
      .where({ id })
      .update(updates)
      .returning('*');
    return row ? mapRow(row) : null;
  }
}
