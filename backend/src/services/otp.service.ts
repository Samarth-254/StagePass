import { createHash, randomInt } from 'crypto';
import jwt from 'jsonwebtoken';
import { ValidationError } from '../errors/AppError';
import { Clock } from '../utils/clock';
import { EmailService } from './email.service';

interface OtpEntry {
  codeHash: string;
  expiresAtMs: number;
  attempts: number;
}

interface VerificationPayload {
  sub: string;
  eventId: string;
  email: string;
  purpose: string;
}

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/**
 * Generates, emails, and verifies 6-digit booking OTPs before issuing short-lived verification tokens.
 */
export class OtpService {
  private readonly store = new Map<string, OtpEntry>();

  constructor(
    private readonly emailService: EmailService,
    private readonly clock: Clock,
    private readonly jwtSecret: string,
  ) {}

  private buildKey(userId: string, eventId: string, email: string): string {
    return `${userId}:${eventId}:${email.trim().toLowerCase()}`;
  }

  async sendBookingOtp(userId: string, eventId: string, email: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const code = String(randomInt(100000, 1000000));
    const expiresAtMs = this.clock.now().getTime() + OTP_TTL_MS;

    this.store.set(this.buildKey(userId, eventId, normalizedEmail), {
      codeHash: hashCode(code),
      expiresAtMs,
      attempts: 0,
    });

    await this.emailService.sendEmail({
      to: normalizedEmail,
      subject: `StagePass Verification Code: ${code}`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="margin: 0 0 12px; color: #0f172a;">Verify your email for StagePass</h2>
          <p style="margin: 0 0 16px; color: #475569; font-size: 14px;">
            Enter this 6-digit verification code to confirm your ticket booking. It expires in 10 minutes.
          </p>
          <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 16px; text-align: center; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #e11d48;">
            ${code}
          </div>
        </div>
      `,
      textContent: `Your StagePass verification code is ${code}. It expires in 10 minutes.`,
    });
  }

  verifyBookingOtp(userId: string, eventId: string, email: string, code: string): string {
    const normalizedEmail = email.trim().toLowerCase();
    const key = this.buildKey(userId, eventId, normalizedEmail);
    const entry = this.store.get(key);

    if (!entry) {
      throw new ValidationError('No verification code found. Please request a new code.', undefined, 'INVALID_OTP');
    }

    if (this.clock.now().getTime() > entry.expiresAtMs) {
      this.store.delete(key);
      throw new ValidationError('Verification code has expired. Please request a new code.', undefined, 'INVALID_OTP');
    }

    if (entry.attempts >= MAX_ATTEMPTS) {
      this.store.delete(key);
      throw new ValidationError('Too many invalid attempts. Please request a new code.', undefined, 'INVALID_OTP');
    }

    if (hashCode(code.trim()) !== entry.codeHash) {
      entry.attempts += 1;
      throw new ValidationError('Invalid verification code.', undefined, 'INVALID_OTP');
    }

    this.store.delete(key);

    const nowSec = Math.floor(this.clock.now().getTime() / 1000);
    return jwt.sign(
      {
        sub: userId,
        eventId,
        email: normalizedEmail,
        purpose: 'booking_otp',
        iat: nowSec,
        exp: nowSec + 15 * 60,
      },
      this.jwtSecret,
    );
  }

  assertValidVerificationToken(
    token: string,
    userId: string,
    eventId: string,
    email: string,
  ): void {
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const payload = jwt.verify(token, this.jwtSecret, {
        clockTimestamp: Math.floor(this.clock.now().getTime() / 1000),
      }) as Partial<VerificationPayload>;
      if (
        payload.purpose !== 'booking_otp' ||
        payload.sub !== userId ||
        payload.eventId !== eventId ||
        payload.email !== normalizedEmail
      ) {
        throw new Error('Mismatch');
      }
    } catch {
      throw new ValidationError(
        'Email verification is invalid or expired. Please verify your email again.',
        undefined,
        'EMAIL_VERIFICATION_REQUIRED',
      );
    }
  }
}
