import { randomUUID } from 'crypto';
import { UserRecord, UserRepository, UserRole } from '../../src/models/user.model';

/**
 * In-memory fake implementation of UserRepository for fast, isolated unit tests.
 */
export class FakeUserModel implements UserRepository {
  private users: UserRecord[] = [];

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return this.users.find((u) => u.email === normalized) ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.users.find((u) => u.id === id) ?? null;
  }

  async create(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<UserRecord> {
    const normalizedEmail = data.email.trim().toLowerCase();
    if (this.users.some((u) => u.email === normalizedEmail)) {
      const pgUniqueError = new Error('duplicate key value violates unique constraint') as Error & {
        code?: string;
      };
      pgUniqueError.code = '23505';
      throw pgUniqueError;
    }

    const user: UserRecord = {
      id: randomUUID(),
      name: data.name,
      email: normalizedEmail,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }

  async updateName(id: string, name: string): Promise<UserRecord | null> {
    const user = this.users.find((u) => u.id === id);
    if (!user) return null;
    user.name = name.trim();
    return user;
  }
}
