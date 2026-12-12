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
      phone: null,
      passwordHash: data.passwordHash,
      role: data.role,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }

  async updateProfile(
    id: string,
    data: { name?: string; phone?: string | null },
  ): Promise<UserRecord | null> {
    const user = this.users.find((u) => u.id === id);
    if (!user) return null;
    if (data.name !== undefined) user.name = data.name.trim();
    if (data.phone !== undefined) user.phone = data.phone ? data.phone.trim() : null;
    return user;
  }
}
