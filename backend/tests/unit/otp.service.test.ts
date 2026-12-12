import { ValidationError } from '../../src/errors/AppError';
import { EmailService } from '../../src/services/email.service';
import { OtpService } from '../../src/services/otp.service';
import { FakeClock } from '../helpers/FakeClock';

describe('OtpService', () => {
  const jwtSecret = 'test-jwt-secret-key-at-least-32-chars-long';

  function setup() {
    const clock = new FakeClock(new Date('2026-06-01T12:00:00.000Z'));
    const sentEmails: Array<{ to: string; subject: string; htmlContent: string }> = [];
    const emailService: EmailService = {
      async sendEmail(payload) {
        sentEmails.push(payload);
      },
    };
    const otpService = new OtpService(emailService, clock, jwtSecret);
    return { clock, sentEmails, otpService };
  }

  it('sends a 6-digit OTP email and verifies it into a scoped verificationToken', async () => {
    const { sentEmails, otpService } = setup();

    await otpService.sendBookingOtp('user-1', 'event-1', 'Alice@Example.com');

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('alice@example.com');
    const codeMatch = sentEmails[0].subject.match(/\b(\d{6})\b/);
    expect(codeMatch).not.toBeNull();
    const code = codeMatch![1];

    const token = otpService.verifyBookingOtp('user-1', 'event-1', 'alice@example.com', code);
    expect(typeof token).toBe('string');

    expect(() =>
      otpService.assertValidVerificationToken(token, 'user-1', 'event-1', 'alice@example.com'),
    ).not.toThrow();

    expect(() =>
      otpService.assertValidVerificationToken(token, 'user-2', 'event-1', 'alice@example.com'),
    ).toThrow(ValidationError);
  });

  it('rejects wrong or expired OTP codes', async () => {
    const { clock, sentEmails, otpService } = setup();

    await otpService.sendBookingOtp('user-1', 'event-1', 'alice@example.com');
    const code = sentEmails[0].subject.match(/\b(\d{6})\b/)![1];

    expect(() =>
      otpService.verifyBookingOtp('user-1', 'event-1', 'alice@example.com', '000000'),
    ).toThrow(ValidationError);

    clock.advanceBy(11 * 60 * 1000);
    expect(() =>
      otpService.verifyBookingOtp('user-1', 'event-1', 'alice@example.com', code),
    ).toThrow(ValidationError);
  });
});
