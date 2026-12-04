// Validate the configured production SMTP transport without printing credentials.
// Usage: pnpm email:check
import { resolveEmailProvider, verifySmtpConnection } from '../apps/api/src/modules/email/email-provider';

const result = await verifySmtpConnection(resolveEmailProvider());
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
