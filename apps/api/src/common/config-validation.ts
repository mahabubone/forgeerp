export interface EnvConfig {
  nodeEnv: string;
  databaseUrl: string;
  redisUrl: string;
  webOrigin: string;
  port: number;
  bootstrapEmail: string;
  bootstrapPassword: string;
}

export function validateConfig(env: Record<string, string | undefined> = process.env): EnvConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const databaseUrl = env.DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp';
  const redisUrl = env.REDIS_URL ?? 'redis://localhost:6379';
  const webOrigin = env.WEB_ORIGIN ?? 'http://localhost:5173';
  const port = Number(env.PORT ?? 3000);
  const bootstrapEmail = env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@forgerp.local';
  const bootstrapPassword = env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-me';

  if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL must be a PostgreSQL URL');
  }
  if (!redisUrl.startsWith('redis://')) throw new Error('REDIS_URL must be a redis URL');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid port');
  if (!bootstrapEmail.includes('@')) throw new Error('BOOTSTRAP_ADMIN_EMAIL must be an email');
  if (nodeEnv !== 'development' && bootstrapPassword === 'change-me') {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be changed outside local development');
  }
  return { nodeEnv, databaseUrl, redisUrl, webOrigin, port, bootstrapEmail, bootstrapPassword };
}

export function redactedConfig(config: EnvConfig) {
  return {
    nodeEnv: config.nodeEnv,
    database: '<set>',
    redis: '<set>',
    webOrigin: config.webOrigin,
    port: config.port,
    bootstrapEmail: config.bootstrapEmail,
    bootstrapPassword: '[redacted]',
  };
}