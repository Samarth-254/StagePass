import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_URL_DIRECT: z.string().min(1).optional(),
  JWT_SECRET: z
    .string({ error: (iss) => (iss.input === undefined ? 'JWT_SECRET is required' : undefined) })
    .min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  CORS_ORIGIN: z.string().min(1, 'CORS_ORIGIN is required'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(31).default(10),
  ADMIN_NAME: z.string().min(1).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(1).optional(),
  DEMO_USER_EMAIL: z.string().email().optional(),
  DEMO_USER_PASSWORD: z.string().min(8).optional(),
  BREVO_API_KEY: z.string().min(1).optional(),
  BREVO_SENDER_EMAIL: z.string().email().optional(),
  BREVO_SENDER_NAME: z.string().min(1).optional(),
  BREVO_REPLY_TO: z.string().email().optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).optional(),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  IMPORT_DEFAULT_TIMEZONE: z.string().min(1).optional(),
});

export type EnvConfig = Readonly<z.infer<typeof envSchema>>;

/**
 * Parses and validates an environment variable map, returning an immutable config object.
 * Fails fast with a single error listing every missing or invalid variable.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): EnvConfig {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');

    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return Object.freeze(result.data);
}

export const env: EnvConfig = parseEnv(process.env);
