import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

if (env.nodeEnv === 'production' && !env.hasExplicitCorsOrigin) {
  logger.warn('CORS_ORIGIN is not set in production; only default localhost origins are allowed');
}

connectDatabase().finally(() => {
  app.listen(env.port, () => {
    logger.info('BriefReady server started', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      aiProvider: env.aiProvider,
    });
  });
});
