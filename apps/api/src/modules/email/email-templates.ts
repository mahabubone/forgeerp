const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function verificationLink(token: string, webOrigin: string): string {
  return `${webOrigin.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(token)}`;
}

export function isValidEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}

export function renderTemplate(name: string, values: Record<string, string>): { subject: string; text: string } {
  const templates: Record<string, { subject: string; body: string }> = {
    password_reset: {
      subject: 'Reset your ForgeERP password',
      body: 'Use this token to reset your password: {{token}}',
    },
    invitation: {
      subject: 'You were invited to {{organization}}',
      body: 'Sign in to ForgeERP to accept your invitation to {{organization}}.',
    },
    email_verification: {
      subject: 'Verify your ForgeERP email address',
      body: 'Verify your email address: {{link}}',
    },
    notification_digest: {
      subject: 'ForgeERP notifications',
      body: 'You have {{count}} unread notifications.',
    },
    report_summary: {
      subject: 'ForgeERP scheduled report: {{report}}',
      body: 'Scheduled {{report}} report for {{organization}}.\n\n{{summary}}\n\nGenerated at {{generatedAt}}. Open ForgeERP to export the full CSV.',
    },
  };
  const template = templates[name];
  if (!template) throw new Error(`Unknown email template: ${name}`);
  const interpolate = (value: string) =>
    value.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
  return {
    subject: interpolate(template.subject),
    text: interpolate(template.body),
  };
}