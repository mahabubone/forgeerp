# NOTIF-005 — Generic SMTP production validation

> **Module:** Notifications  
> **Status:** Verified  
> **Priority:** Follow-up slice  
> **Owner:** Engineering  
> **Created:** 2026-12-04  
> **Related:** [`NOTIF-004`](./NOTIF-004-production-email-provider.md), [`next-slices-plan.md`](../../../sdd/next-slices-plan.md)

---

## 1. Summary

The production email transport stays vendor-agnostic: any SMTP server can be selected through environment variables. This slice makes that choice operable by adding a shell validation command and a staging runbook, without vendor SDKs or committed credentials.

### Scope

**In scope:** `pnpm email:check` CLI that resolves the provider config, performs a connection test, prints a redacted result and exits non-zero on failure; staging-guide SMTP matrix and validation steps; tests with an injected transport.

**Out of scope:** choosing a specific vendor, third-party SDKs, DKIM/SPF setup, email marketing, sending real mail from tests.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Engineer | Validate SMTP configuration before staging launch | Shell / environment access |
| Administrator | Set SMTP settings through environment | Deployment configuration |

## 3. Open questions

- **OQ-1:** Confirm that a connection test (no test message) is sufficient for launch validation; default: yes.
- **OQ-2:** Confirm whether the CLI should also require `SMTP_FROM`; default: no, sender is validated when sending.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-NOTIF-005-001 | Credentials MUST come only from environment variables; none may be committed or printed. |
| BR-NOTIF-005-002 | `EMAIL_PROVIDER=local` MUST be rejected outside development/test. |
| BR-NOTIF-005-003 | The CLI MUST print only redacted provider information and MUST exit non-zero on a failed connection. |
| BR-NOTIF-005-004 | The validation MUST reuse the same provider resolver as the application; no second configuration path. |
| BR-NOTIF-005-005 | Templates MUST remain provider-independent. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `pnpm email:check` | Verify configured SMTP transport | Redacted output, non-zero on failure |
| `GET /api/v1/email/provider` | Show non-secret config | `org.view` |
| `POST /api/v1/email/verify-connection` | Verify transport from the UI | `org.manage` |

## 6. Acceptance criteria

- With SMTP settings present, `pnpm email:check` succeeds and shows no secrets.
- With missing or wrong settings, it fails with a generic message and a non-zero exit code.
- `EMAIL_PROVIDER=local` cannot be used in staging/production.
- The staging guide documents every required and optional SMTP variable and the validation command.

## 7. Verification plan (test-first)

- Unit: provider validator with an injected transport for success, failure, and redaction.
- Operational: run the CLI against local Mailpit and against an intentionally invalid host.
- API: reuse NOTIF-004 redacted endpoint tests.
- Docs: staging guide updated.

## 8. Dependencies

- NOTIF-004 provider resolver and endpoints.
- OPS-002 configuration validation conventions.
- Existing `nodemailer` dependency.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** unit (redacted verifier), CLI runs against Mailpit and an invalid host, staging guide
- **Verified date:** 2026-12-04
