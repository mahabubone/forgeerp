# FILE-001 — File attachments and uploads

> **Module:** platform  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Users can attach files to business documents and partners with validated type, size, organization scoping, and audit trail.

### Scope
**In scope:** local filesystem storage for pilot (no public URL), upload validation (type/size), attachment list/download/delete, org scoping, audit entries.
**Out of scope:** external object storage, image processing, virus scanning service, public sharing links.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | Attach/download files | Module view/manage permission |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-FILE-001-001 | Uploads MUST validate type and size at the API boundary. |
| BR-FILE-001-002 | Files MUST be organization scoped and never served cross-tenant. |
| BR-FILE-001-003 | Deletion MUST be audited and reversible only by restore from backup. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/attachments` | Upload | Multipart/form-data |
| `GET /api/v1/attachments/:id` | Download | Org scoped |
| `DELETE /api/v1/attachments/:id` | Delete | Manage permission |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: type/size validators. Integration: storage and org scoping. API: validation and permissions. Browser: upload/download/delete states.

## 8. Dependencies

- product-specs §22.3 upload validation.
- AUDIT-002 audit events.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** FILE-001 — File attachments and uploads; see repository modules and migrations.
- **Tests:** unit/API attachment tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
