# AUDIT-001 — Audit history and document activity

> **Module:** Platform  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Updated:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §15.1, §15.3, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §5.3, §9.3

---

## 1. Summary

### User problem

Users need to see what happened to a document and who did it, especially for approvals, postings, reversals, and inventory changes, without exposing sensitive values.

### Desired outcome

Important actions are recorded with actor, action, entity, timestamp, and summary. Document detail pages show an activity history, and authorized users can query organization-scoped audit entries.

### Scope

**In scope**

- Audit entry model: organization, actor, action, entity type, entity id, summary/reason, timestamp.
- Recording of document creation, submission, approval, posting, reversal, cancellation, inventory posting, work-order release/completion, user/role and organization setting changes.
- Activity history endpoint by entity and organization list endpoint.
- Activity panel on document detail pages, permission and organization scoped.

**Out of scope**

- Log aggregation infrastructure, SIEM integration, and external audit storage.
- Storing passwords, tokens, bank details, or unnecessary sensitive payloads.
- Tamper-proof cryptographic audit chains (not required in P0).
- Audit exports and retention policies beyond basic querying.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| All authenticated users | View activity for records they may read | Module view permission + organization scope |
| Administrator / Auditor | Query organization audit history | `audit.view` |

## 3. Preconditions and assumptions

### Preconditions

- Audit records already written by S1–S7 services; authenticated organization context.

### Assumptions

- Audit entries are append-only; no edit/delete endpoints.
- Summaries are human-readable and avoid sensitive values.
- An audit link does not grant access to the underlying record.

### Open questions

- **OQ-AUDIT-001-1:** Are read actions audited? Default assumption: no; only state-changing actions.
- **OQ-AUDIT-001-2:** Is the audit list available to all users? Default assumption: only `audit.view`; document activity is available with the document's view permission.

## 4. User workflow

### Main flow

1. A user opens a document detail page and selects the Activity tab.
2. The system returns audit entries for that entity, scoped to the active organization.
3. The user sees actor, action, timestamp, and summary/reason.
4. An auditor queries the organization audit list with filters.

### Alternative and failure flows

- **Unauthorized entity:** activity request returns not found/forbidden without revealing the record.
- **No entries:** explicit empty state.
- **Sensitive value attempt:** service rejects or redacts before storing.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-AUDIT-001-001 | Append-only | Audit entries MUST NOT be edited or deleted through the API. |
| BR-AUDIT-001-002 | Required fields | Each entry MUST include actor, action, entity type/id, timestamp, and summary. |
| BR-AUDIT-001-003 | Sensitive data | Passwords, tokens, bank details, and unnecessary personal data MUST NOT be stored. |
| BR-AUDIT-001-004 | Organization scope | Audit queries MUST be scoped to the active organization. |
| BR-AUDIT-001-005 | No access bypass | An audit entry MUST NOT grant access to the underlying record. |

## 6. Lifecycle and status transitions

Append-only records; no lifecycle.

## 7. Data and business impact

### Records involved

- Existing `audit_logs` table and new query endpoints; document detail activity panels.

### Side effects

- None beyond recorded history.

### Transaction expectations

- Audit writes remain inside the business transaction they describe (already implemented in S1–S7).

## 8. UI behavior

### Entry point

Document detail → Activity tab; Settings → Audit History for auditors.

### Main interface

- Activity timeline with actor, action, timestamp, and summary.
- Organization audit list with filters (actor, action, entity type, date).

### UI states and feedback

- Loading, empty, error, and no-results states.
- No sensitive values displayed.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/audit/entities/:entityType/:entityId` | Activity for one record | Scoped; requires related view permission |
| `GET /api/v1/audit` | Organization audit list | `audit.view`; filters |

## 10. Acceptance criteria

### AC-AUDIT-001-001 — Posting visible in history

```gherkin
Scenario: View journal activity
  Given a posted journal with an approval and posting action
  When the journal detail activity is opened
  Then both actions appear with actor and timestamp
```

### AC-AUDIT-001-002 — Scoped and append-only

```gherkin
Scenario: Cross-organization audit access
  Given a user without audit.view
  When they request the organization audit list
  Then the request is rejected
  And no audit entry from another organization is returned
```

### AC-AUDIT-001-003 — Sensitive values

```gherkin
Scenario: Reversal summary
  Given a reversal with a reason
  When the activity is viewed
  Then the reason is shown
  And no password, token, or bank value appears
```

## 11. Dependencies and related features

- S1–S7 services already emit audit entries; REP-001 detail page integration.

## 12. Non-functional considerations

- Indexed queries by organization, entity, and date; pagination for large histories.

## 13. Verification plan (test-first)

1. **Unit first:** summary sanitization helpers and filter normalization.
2. **Integration:** org scoping, append-only behavior, entity lookup, sensitive-value redaction.
3. **API:** permissions, validation, 400/403/404 responses.
4. **E2E:** post a document → view activity → attempt unauthorized audit list.

## 14. Implementation notes

- Do not add a new audit framework; expose and query the existing table.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted OQ-AUDIT-001-1 and -2: read actions are not audited and the organization audit list requires audit.view. | User accepted stated defaults at the S8 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 8 — `apps/api` audit query endpoints over the existing append-only table; `apps/web` Audit History page.
- **Tests:** `pnpm test:all` on 2026-12-01 — 192 tests passed (50 API unit, 65 web unit, 38 integration, 31 API, 8 E2E). Manual checks: entity activity, organization list with audit.view, and org scoping.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the reporting workflow. Email/push, scheduled digests, PDF export, and notification preferences remain deferred.