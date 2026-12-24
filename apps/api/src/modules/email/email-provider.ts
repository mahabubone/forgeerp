import nodemailer from 'nodemailer';

export interface EmailProviderConfig {
  provider: 'local' | 'smtp' | 'demo';
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from?: string;
}

export function resolveEmailProvider(
  env: Record<string, string | undefined> = process.env,
): EmailProviderConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const demoMode = env.DEMO_MODE === 'true';
  const localAllowed = nodeEnv === 'development' || nodeEnv === 'test';
  const configured = env.EMAIL_PROVIDER?.trim().toLowerCase();

  if (!configured) {
    if (demoMode) return { provider: 'demo', host: 'simulated', port: 0, secure: false };
    return resolveEmailProvider({ ...env, EMAIL_PROVIDER: localAllowed ? 'local' : 'smtp' });
  }
  if (configured === 'demo') return { provider: 'demo', host: 'simulated', port: 0, secure: false };
  if (configured !== 'local' && configured !== 'smtp') {
    throw new Error('EMAIL_PROVIDER must be local, smtp or demo');
  }
  if (configured === 'local' && !localAllowed) {
    throw new Error('local mail catcher is not allowed outside development');
  }
  if (configured === 'local') {
    return {
      provider: 'local',
      host: env.MAIL_HOST ?? 'localhost',
      port: Number(env.MAIL_PORT ?? 1025),
      secure: false,
    };
  }

  const host = env.SMTP_HOST;
  if (!host) throw new Error('SMTP_HOST is required for the smtp provider');
  const port = Number(env.SMTP_PORT ?? 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('SMTP_PORT must be a valid port');
  if (nodeEnv === 'production' && (!env.SMTP_USER || !env.SMTP_PASSWORD)) {
    throw new Error('SMTP_USER and SMTP_PASSWORD are required for the smtp provider in production');
  }
  return {
    provider: 'smtp',
    host,
    port,
    secure: (env.SMTP_SECURE ?? 'false').toLowerCase() === 'true',
    ...(env.SMTP_USER ? { user: env.SMTP_USER } : {}),
    ...(env.SMTP_PASSWORD ? { password: env.SMTP_PASSWORD } : {}),
    ...(env.SMTP_FROM ? { from: env.SMTP_FROM } : {}),
  };
}

export function redactedProvider(config: EmailProviderConfig) {
  return {
    provider: config.provider,
    host: config.host,
    port: config.port,
    secure: config.secure,
    from: config.from ?? '[redacted]',
    auth: config.user ? '[configured]' : '[none]',
  };
}

export async function verifySmtpConnection(
  config: EmailProviderConfig,
  verify?: () => Promise<unknown>,
): Promise<{ ok: boolean; provider: ReturnType<typeof redactedProvider> }> {
  if (config.provider === 'demo') {
    return { ok: true, provider: redactedProvider(config) };
  }
  try {
    if (verify) {
      await verify();
    } else {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        ...(config.user && config.password
          ? { auth: { user: config.user, pass: config.password } }
          : {}),
      });
      await transporter.verify();
    }
    return { ok: true, provider: redactedProvider(config) };
  } catch {
    return { ok: false, provider: redactedProvider(config) };
  }
}
