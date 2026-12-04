# OPS-002 — Configuration and secrets validation

> **Module:** platform  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Configuration is validated at startup with clear failures; unsafe demo defaults cannot be used in staging; secrets are never logged or committed.

### Scope
**In scope:** env schema validation, fail-fast startup, production guard for bootstrap password and demo secrets, documented variable inventory, redacted config dump for support.
**Out of scope:** external secret manager, vault, cloud KMS.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Engineer | Deploy staging | Environment access |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-002-001 | Startup MUST fail when required variables are missing or invalid. |
| BR-OPS-002-002 | `change-me` and demo-only values MUST be rejected outside local development. |
| BR-OPS-002-003 | Configuration output MUST redact secrets. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| No new user-facing API; startup diagnostics only. |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: schema validation and redaction. Integration: startup with invalid env. API: health reflects validated config. Docs: staging guide updated.

## 8. Dependencies

- OPS-001 logging.
- .env.example remains safe.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** OPS-002 — Configuration and secrets validation; see repository modules and migrations.
- **Tests:** unit config validation tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
