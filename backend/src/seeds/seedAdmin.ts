import bcrypt from 'bcryptjs';
import { PublicUser, UserRepository } from '../models/user.model';

export interface SeedAdminInput {
  name: string;
  email: string;
  password: string;
  bcryptSaltRounds: number;
}

export interface SeedAdminResult {
  created: boolean;
  user: PublicUser;
}

/**
 * Idempotently creates the initial admin user if no account exists for the given email.
 */
export async function seedAdmin(
  userModel: UserRepository,
  input: SeedAdminInput,
): Promise<SeedAdminResult> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await userModel.findByEmail(normalizedEmail);

  if (existing) {
    return {
      created: false,
      user: {
        id: existing.id,
        name: existing.name,
        email: existing.email,
        phone: existing.phone,
        role: existing.role,
      },
    };
  }

  const passwordHash = await bcrypt.hash(input.password, input.bcryptSaltRounds);
  const created = await userModel.create({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
  });

  return {
    created: true,
    user: {
      id: created.id,
      name: created.name,
      email: created.email,
      phone: created.phone,
      role: created.role,
    },
  };
}
