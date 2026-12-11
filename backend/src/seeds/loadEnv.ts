import dotenv from 'dotenv';
import path from 'path';

// Load .env first so local dev settings take precedence over .env.test fallbacks.
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.test') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.test.local') });
