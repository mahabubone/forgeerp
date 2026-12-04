# ForgeERP — Operational Readiness Gap Audit

> **Date:** 2026-12-03  
> **Scope:** Real-world operating demands not covered by the approved P0/product-demo scope.  
> **Basis:** `docs/product-specs.md` §5.1, §14, §15, §22, §26; `docs/sdd/specs/auth/`; current API/schema/config; `docs/operations/`.  
> **Note:** Read-only audit. No code changed. The earlier `auth-operational-readiness-audit.md` is a subset of this audit.

---

## 1. Why these gaps exist

Most were **explicitly out of scope for the demo-first release**, not implementation mistakes:

- `AUTH-001` excludes self-registration, MFA, and password reset; `AUTH-002` excludes password reset and self-registration and only invites existing accounts.
- `product-specs.md` §5.1 limits access to “basic session management”.
- §15.2 says P0 notifications are in-app only; §5.2 lists scheduled reports/email notifications outside P0.
- §14 allows PDF export after the report is stable; print-friendly views are implemented.
- §22.3 says file uploads, if enabled, must validate type and size — uploads were never enabled.
- §22.1 requires backups to be documented and tested; the procedure is documented, not automated.
- §22.2 defines p95 targets; no measurement harness exists.

The current system is correct against that agreed scope. It is **not ready for unattended pilot operation**.

## 2. Consolidated findings

| ID | Gap | Evidence | Real-world demand | Severity |
| -- | --- | -------- | ----------------- | -------- |
| G-01 | No password change/reset/forgot flow, forced rotation, or password policy | Auth API has only login/logout/me; `users` has no password metadata | Credential hygiene and recovery | High |
| G-02 | No account onboarding by invitation or self-service profile | `MembersService.invite` rejects unknown email; no profile endpoint | Add/remove staff, update details | High |
| G-03 | No lockout/rate limiting, session inventory, or revoke-all | Failed logins are untracked; sessions table has no list/revoke-all API | Brute-force and lost-device response | High |
| G-04 | No MFA | No TOTP/recovery-code tables or endpoints | Protect privileged roles | Medium–High |
| G-05 | No email delivery service | No SMTP/mail dependency; in-app notifications only | Reset links, invitations, alerts | High |
| G-06 | No scheduled reports or email digests | Manual CSV export only | Periodic operational reporting | Medium |
| G-07 | No PDF document export | Browser print only | Shareable finance/sales documents | Medium |
| G-08 | Audit log has no retention/immutability policy or auth events | `audit_logs` append-only by convention; no auth events | Compliance and incident review | High |
| G-09 | No structured logging, correlation IDs, metrics, or readiness detail | API uses `console.log`; `/health` only | Operability and incident triage | High |
| G-10 | No configuration/secrets validation or bootstrap rotation | `.env.example` has `change-me`; no fail-fast config check | Safe staging deployment | High |
| G-11 | No file attachments/uploads with type/size validation | No upload endpoint or storage | Supporting documents for partners/documents | Medium |
| G-12 | Backups are manual, not scheduled or drill-tested automatically | `backup-restore.md` is a manual procedure | Recovery assurance | High |
| G-13 | Performance targets are unmeasured | §22.2 targets exist; no benchmark script | Responsive pilot experience | Medium |
| G-14 | No personal-data retention/export/deletion workflow | No privacy endpoints or retention rules | Data-subject requests and offboarding | Medium |
| G-15 | Membership deactivation does not revoke user sessions | `MembersService.update` changes membership status only | Immediate access removal on offboarding | High |

## 3. Readiness conclusion

- **Product demo:** ready.
- **Pilot/staging:** not ready for unattended operation. The highest risks are identity/recovery, email delivery, audit/observability, backup assurance, and access revocation.

## 4. Explicitly deferred by prior product decisions (not re-specced here)

Batch/serial tracking, quality inspection, advanced routing/capacity, labor/overhead costing, supplier portal, statutory filings beyond draft summaries, bank feeds/cash pooling/advanced treasury, barcode/offline sync, and PDF generation were previously recorded as deferred. This audit does not reopen them except where listed above.

## 5. Decision

- **Decision:** pending — specs drafted for user review; no implementation authorized.
- **Owner:** User (confirmation + consent), Engineering (specs).

---
