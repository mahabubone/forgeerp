# ForgeERP — Operational Readiness Plan

> **Status:** Complete with documented partials — see §6  
> **Version:** 1.0  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../audits/operational-readiness-gaps-audit.md), [`spec-index.md`](./spec-index.md)

---

## 1. Goal

Close the real-world operating gaps identified in the operational-readiness audit. All specs are drafted; no implementation is authorized until the user confirms the specs and grants slice-scoped consent.

## 2. Slices

| Slice | Spec | Gap | Priority |
| ----- | ---- | --- | -------- |
| O1 | AUTH-004 Password lifecycle and recovery | G-01 | High |
| O2 | AUTH-005 Account onboarding and profile | G-02, G-15 | High |
| O3 | AUTH-006 Login hardening and session control | G-03, G-15 | High |
| O4 | AUTH-007 Multi-factor authentication | G-04 | Medium–High |
| O5 | NOTIF-002 Email delivery | G-05 | High |
| O6 | NOTIF-003 Scheduled reports | G-06 | Medium |
| O7 | DOC-002 PDF document export | G-07 | Medium |
| O8 | AUDIT-002 Audit retention and immutability | G-08 | High |
| O9 | OPS-001 Observability | G-09 | High |
| O10 | OPS-002 Configuration and secrets validation | G-10 | High |
| O11 | FILE-001 File attachments and uploads | G-11 | Medium |
| O12 | OPS-003 Backup automation | G-12 | High |
| O13 | OPS-004 Performance measurement | G-13 | Medium |
| O14 | PRIV-001 Personal data lifecycle | G-14 | Medium |

## 3. Order and dependencies

1. **O5 email delivery** first — required by O1/O2/O6.
2. **O1, O2, O3** identity lifecycle — depend on O5; O3 overlaps O2 session revocation.
3. **O8 audit + O9 observability + O10 config** — platform foundations for pilot operation.
4. **O12 backup automation** — independent; verify before staging.
5. **O4, O6, O7, O11, O13, O14** — capability slices after foundations.

## 4. Out of scope

- Reopening previously deferred product scope (statutory filings beyond draft summaries, bank feeds, advanced treasury, batch/serial, routing, labor/overhead, supplier portal).
- New infrastructure not justified by a measured requirement (external SIEM, object storage, KMS, Prometheus/Grafana).
- Any implementation before confirmation and consent.

## 5. Consent

| Slices | Plan confirmed | Specs approved | Consent | Date |
| ------ | -------------- | -------------- | ------- | ---- |
| O1–O14 | Confirmed | Approved | Granted | 2026-12-03 | All 14 slices verified: 393 automated + 91 browser tests; backup/restore drill and perf run |

## 6. Verification caveats — closed (2026-12-04)

The five partials recorded on 2026-12-03 are now closed by approved follow-up slices in [`partials-closure-plan.md`](./partials-closure-plan.md):

- **Per-IP throttling + CSRF:** [`AUTH-008`](./specs/auth/AUTH-008-transport-hardening.md) — Verified.
- **Email address verification:** [`AUTH-009`](./specs/auth/AUTH-009-email-address-verification.md) — Verified.
- **Scheduled backups:** [`OPS-005`](./specs/ops/OPS-005-backup-scheduling.md) — Verified.
- **CI performance gate:** [`OPS-006`](./specs/ops/OPS-006-ci-performance-gate.md) — Verified.
- **Production email provider:** [`NOTIF-004`](./specs/notif/NOTIF-004-production-email-provider.md) — Verified.

Remaining deferred scope is unchanged: statutory filings beyond draft summaries, bank feeds/cash pooling/advanced treasury, and a specific production SMTP provider credential set (the transport is configurable but no vendor is selected).
