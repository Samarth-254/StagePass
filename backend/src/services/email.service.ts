export interface SendEmailPayload {
  to: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
}

export interface EmailService {
  sendEmail(payload: SendEmailPayload): Promise<void>;
}

export interface BrevoConfig {
  apiKey: string;
  senderEmail: string;
  senderName: string;
  replyTo?: string;
}

/**
 * Transactional email sender backed by the Brevo v3 SMTP API.
 */
export class BrevoEmailService implements EmailService {
  constructor(private readonly config: BrevoConfig) {}

  async sendEmail(payload: SendEmailPayload): Promise<void> {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': this.config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          email: this.config.senderEmail,
          name: this.config.senderName,
        },
        ...(this.config.replyTo ? { replyTo: { email: this.config.replyTo } } : {}),
        to: [{ email: payload.to, ...(payload.toName ? { name: payload.toName } : {}) }],
        subject: payload.subject,
        htmlContent: payload.htmlContent,
        ...(payload.textContent ? { textContent: payload.textContent } : {}),
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Brevo email failed (${response.status}): ${errorText}`);
    }
  }
}

/**
 * No-op email service used in automated tests or when Brevo credentials are not configured.
 */
export class NoopEmailService implements EmailService {
  async sendEmail(_payload: SendEmailPayload): Promise<void> {
    // Intentionally a no-op
  }
}
