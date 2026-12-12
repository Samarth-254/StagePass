import { Knex } from 'knex';

export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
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
  updateName(id: string, name: string): Promise<UserRecord | null>;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

function mapRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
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

  async updateName(id: string, name: string): Promise<UserRecord | null> {
    const [row] = await this.db<UserRow>('users')
      .where({ id })
      .update({ name: name.trim() })
      .returning('*');
    return row ? mapRow(row) : null;
  }
}
