import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors/AppError';
import { PublicUser, UserRecord, UserRepository } from '../models/user.model';

export interface AuthConfig {
  bcryptSaltRounds: number;
  jwtSecret: string;
  jwtExpiresIn: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResult {
  token: string;
  user: PublicUser;
}

function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === '23505'
  );
}

/**
 * Handles user registration, password hashing, credential verification, and JWT issuance.
 */
export class AuthService {
  constructor(
    private readonly userModel: UserRepository,
    private readonly config: AuthConfig,
  ) {}

  async register(input: RegisterInput): Promise<PublicUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userModel.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('Email is already registered', undefined, 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, this.config.bcryptSaltRounds);

    try {
      const created = await this.userModel.create({
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'user',
      });
      return toPublicUser(created);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictError('Email is already registered', undefined, 'EMAIL_ALREADY_EXISTS');
      }
      throw err;
    }
  }

  async login(input: LoginInput): Promise<LoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userModel.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password', undefined, 'INVALID_CREDENTIALS');
    }

    const matches = await bcrypt.compare(input.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Invalid email or password', undefined, 'INVALID_CREDENTIALS');
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      this.config.jwtSecret,
      { expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'] },
    );

    return {
      token,
      user: toPublicUser(user),
    };
  }

  async updateProfile(
    userId: string,
    data: { name?: string; phone?: string | null },
  ): Promise<PublicUser> {
    const updated = await this.userModel.updateProfile(userId, data);
    if (!updated) {
      throw new NotFoundError('User not found');
    }
    return toPublicUser(updated);
  }
}
