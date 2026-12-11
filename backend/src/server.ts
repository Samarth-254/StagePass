import 'dotenv/config';
import { createApp } from './app';
import { env } from './config/env';
import { createContainer } from './container';

const container = createContainer();
const app = createApp({
  corsOrigin: container.corsOrigin,
  healthController: container.healthController,
});

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
});
