export type PaymentProviderId = 'mock_payment' | 'paystation_sim';
export type SmsProviderId = 'none' | 'mock' | 'gotisms_sim';

export interface EnvConfig {
  nodeEnv: string;
  databaseUrl: string;
  redisUrl: string;
  webOrigin: string;
  port: number;
  bootstrapEmail: string;
  bootstrapPassword: string;
  demoMode: boolean;
  swaggerEnabled: boolean;
  trustProxy: boolean;
  trustProxyHops: number;
  webhookSigningSecret: string;
  workerEnabled: boolean;
  workerEmbedded: boolean;
  inProcessMaintenance: boolean;
  paymentProvider: PaymentProviderId;
  smsProvider: SmsProviderId;
}

function resolvePaymentProvider(value: string | undefined, demoMode: boolean): PaymentProviderId {
  const raw = (value ?? 'mock_payment').trim().toLowerCase();
  if (raw === 'mock' || raw === 'mock_payment') return 'mock_payment';
  if (raw === 'paystation_sim') return 'paystation_sim';
  throw new Error(
    demoMode
      ? 'Demo mode cannot select a real payment provider'
      : 'Unsupported PAYMENT_PROVIDER; use mock_payment or paystation_sim',
  );
}

function resolveSmsProvider(value: string | undefined, demoMode: boolean): SmsProviderId {
  const raw = (value ?? 'none').trim().toLowerCase();
  if (raw === 'none' || raw === '') return 'none';
  if (raw === 'mock' || raw === 'mock_sms') return 'mock';
  if (raw === 'gotisms_sim') return 'gotisms_sim';
  throw new Error(
    demoMode
      ? 'Demo mode cannot select a real SMS provider'
      : 'Unsupported SMS_PROVIDER; use none, mock or gotisms_sim',
  );
}

export function validateConfig(env: Record<string, string | undefined> = process.env): EnvConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const production = nodeEnv === 'production';
  const databaseUrl = env.DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp';
  const redisUrl = env.REDIS_URL ?? 'redis://localhost:6379';
  const webOrigin = env.WEB_ORIGIN ?? 'http://localhost:5173';
  const port = Number(env.PORT ?? 3000);
  const bootstrapEmail = env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@forgerp.local';
  const bootstrapPassword = env.BOOTSTRAP_ADMIN_PASSWORD ?? 'change-me';
  const demoMode = env.DEMO_MODE === 'true';
  const swaggerEnabled = env.SWAGGER_ENABLED === 'true' || !production;
  const rawTrustProxyHops = env.TRUST_PROXY_HOPS ?? (env.TRUST_PROXY === 'true' ? '1' : '0');
  const trustProxyHops = Number(rawTrustProxyHops);
  const trustProxy = trustProxyHops > 0;
  const webhookSigningSecret = env.WEBHOOK_SIGNING_SECRET ?? 'local-demo-webhook-signing-secret';
  const workerEnabled = env.WORKER_ENABLED !== 'false';
  const workerEmbedded = env.WORKER_EMBEDDED === 'true';
  const inProcessMaintenance = env.IN_PROCESS_MAINTENANCE === 'true';
  const paymentProvider = resolvePaymentProvider(env.PAYMENT_PROVIDER, demoMode);
  const smsProvider = resolveSmsProvider(env.SMS_PROVIDER, demoMode);

  if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL must be a PostgreSQL URL');
  }
  if (
    (!workerEnabled ? env.REDIS_URL !== undefined : true) &&
    !redisUrl.startsWith('redis://') &&
    !redisUrl.startsWith('rediss://')
  ) {
    throw new Error('REDIS_URL must be a redis:// or rediss:// URL');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid port');
  if (!bootstrapEmail.includes('@')) throw new Error('BOOTSTRAP_ADMIN_EMAIL must be an email');
  if (
    !Number.isInteger(trustProxyHops) ||
    trustProxyHops < 0 ||
    trustProxyHops > 5
  ) {
    throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 5');
  }
  if (workerEmbedded && !workerEnabled) {
    throw new Error('WORKER_EMBEDDED requires WORKER_ENABLED=true');
  }
  if (nodeEnv !== 'development' && bootstrapPassword === 'change-me') {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be changed outside local development');
  }
  if (production) {
    if (!demoMode) throw new Error('DEMO_MODE=true is required for the public portfolio deployment');
    if (
      !webOrigin
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
        .every((origin) => origin.startsWith('https://') && !origin.includes('localhost'))
    ) {
      throw new Error('WEB_ORIGIN must be the exact public https origin');
    }
    if (!env.WEBHOOK_SIGNING_SECRET || env.WEBHOOK_SIGNING_SECRET.length < 24) {
      throw new Error('WEBHOOK_SIGNING_SECRET (>=24 chars) is required in production');
    }
    if (workerEnabled && !env.REDIS_URL) {
      throw new Error('REDIS_URL is required when the worker is enabled in production');
    }
  }
  return {
    nodeEnv,
    databaseUrl,
    redisUrl,
    webOrigin,
    port,
    bootstrapEmail,
    bootstrapPassword,
    demoMode,
    swaggerEnabled,
    trustProxy,
    trustProxyHops,
    webhookSigningSecret,
    workerEnabled,
    workerEmbedded,
    inProcessMaintenance,
    paymentProvider,
    smsProvider,
  };
}

export function redactedConfig(config: EnvConfig) {
  return {
    nodeEnv: config.nodeEnv,
    database: '<set>',
    redis: config.workerEnabled ? '<set>' : '<disabled>',
    webOrigin: config.webOrigin,
    port: config.port,
    bootstrapEmail: config.bootstrapEmail,
    bootstrapPassword: '[redacted]',
    demoMode: config.demoMode,
    swaggerEnabled: config.swaggerEnabled,
    trustProxy: config.trustProxy,
    trustProxyHops: config.trustProxyHops,
    webhookSigningSecret: '[redacted]',
    workerEnabled: config.workerEnabled,
    workerEmbedded: config.workerEmbedded,
    inProcessMaintenance: config.inProcessMaintenance,
    paymentProvider: config.paymentProvider,
    smsProvider: config.smsProvider,
  };
}
