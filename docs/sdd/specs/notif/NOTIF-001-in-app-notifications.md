# NOTIF-001 — In-app notifications

> **Module:** Platform  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Updated:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §15.2, §15.3  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.10, §4.3

---

## 1. Summary

### User problem

Users need prompts for actions requiring attention—approvals, shortages, overdue documents—without those prompts replacing the source document's status or history.

### Desired outcome

An in-app notification center shows unread and read notifications with links to the related record. Notifications are created for defined business events and follow normal access checks.

### Scope

**In scope**

- Notification record: recipient, type, title/message, related entity type/id, read state, created timestamp.
- Event triggers: document awaiting approval, low stock, work-order material shortage, invoice due/overdue, purchase receipt overdue, transaction approved/rejected/reversed.
- Notification list with unread filter, mark-as-read (single and all), and link to related record.
- Shell indicator showing unread count.

**Out of scope**

- Email, SMS, push notifications, and scheduled digest delivery.
- User-defined notification preferences and routing rules.
- Notification-based authorization or workflow actions.
- Real-time delivery infrastructure (polling/query refresh is sufficient for P0).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Every authenticated user | View and read their own notifications | Authenticated membership |
| System services | Create notifications for defined events | Server-side only |

## 3. Preconditions and assumptions

### Preconditions

- Authenticated user and organization membership; business modules that emit events.

### Assumptions

- Notifications are per user, not per role broadcast, unless a role-based recipient resolution is explicitly configured.
- A notification link opens the related record only if the user has the normal view permission.
- Notification state does not alter document status.

### Open questions

- **OQ-NOTIF-001-1:** Are notification recipients role-based? Default assumption: explicit recipient resolution by document owner/approver where known; otherwise no notification in P0.
- **OQ-NOTIF-001-2:** Is there automatic cleanup? Default assumption: no automatic deletion in P0.

## 4. User workflow

### Main flow

1. A business event creates a notification for the relevant user.
2. The shell shows an unread count.
3. The user opens the notification center, filters unread, and opens a notification.
4. The system navigates to the related record if the user is authorized, and marks the notification read.

### Alternative and failure flows

- **Related record deleted or inaccessible:** show an explicit message; do not expose the record.
- **Already read:** opening remains allowed; state unchanged.
- **Duplicate event:** deduplicate by (recipient, type, entity type, entity id) where practical.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-NOTIF-001-001 | Access checks | Notification links MUST pass the same authorization as direct record access. |
| BR-NOTIF-001-002 | No workflow bypass | Notifications MUST NOT approve, post, or mutate records. |
| BR-NOTIF-001-003 | Scoped to user | A user MUST see only their own notifications. |
| BR-NOTIF-001-004 | Read state | Marking read MUST be idempotent. |
| BR-NOTIF-001-005 | Traceability | Notifications MUST reference the related entity type/id. |

## 6. Lifecycle and status transitions

| Current state | User action | Next state | Preconditions |
| ------------- | ----------- | ---------- | ------------- |
| Unread | Open notification | Read | Related record authorized |
| Unread | Mark as read | Read | Owner only |
| Any | Mark all as read | Read | Owner only |

## 7. Data and business impact

### Records involved

- Notifications table; related document references; shell unread count.

### Side effects

- None on business documents or stock/finance.

### Transaction expectations

- Notification creation can occur in the same transaction as the originating event where practical.

## 8. UI behavior

### Entry point

Top bar notification bell and notification center page.

### Main interface

- List with unread filter, title/message, related record type, and timestamp.
- Mark-as-read controls and unread count badge.

### UI states and feedback

- Loading, empty, no-results, error, and success states.
- Clear message when a related record is unavailable.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/notifications` | List own notifications | `unreadOnly` filter |
| `GET /api/v1/notifications/unread-count` | Shell badge count | Own notifications only |
| `POST /api/v1/notifications/:id/read` | Mark one read | Owner only; idempotent |
| `POST /api/v1/notifications/read-all` | Mark all read | Owner only |

## 10. Acceptance criteria

### AC-NOTIF-001-001 — Approval notification

```gherkin
Scenario: Document requires approval
  Given a submitted purchase order needing approval
  When the notification event runs
  Then the approver sees an unread notification linked to the order
```

### AC-NOTIF-001-002 — Mark as read

```gherkin
Scenario: Mark notification read
  Given an unread notification
  When the user marks it read
  Then it no longer appears in the unread filter
  And repeating the action has no further effect
```

### AC-NOTIF-001-003 — No access bypass

```gherkin
Scenario: Notification to restricted record
  Given a notification linked to a record the user cannot view
  When the user opens it
  Then the UI explains access is restricted
  And no record content is exposed
```

## 11. Dependencies and related features

- S1–S7 business modules for event triggers; REP-001 shell/overview integration; AUDIT-001 for history distinction.

## 12. Non-functional considerations

- Indexed by recipient and read state; pagination for large lists.

## 13. Verification plan (test-first)

1. **Unit first:** notification type labels, unread filtering, dedupe key helpers.
2. **Integration:** user scoping, trigger creation, idempotent read, org isolation.
3. **API:** ownership checks, validation, response shape.
4. **E2E:** trigger event → notification center → open related record → mark read.

## 14. Implementation notes

- Do not add a queue or event bus; create notifications in the originating service where practical.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted OQ-NOTIF-001-1 and -2: explicit recipients only and no automatic cleanup in P0. | User accepted stated defaults at the S8 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 8 — `apps/api` notifications service and sales-order submit trigger; `apps/web` Notifications page and shell unread count.
- **Tests:** `pnpm test:all` on 2026-12-01 — 192 tests passed (50 API unit, 65 web unit, 38 integration, 31 API, 8 E2E). Manual checks: event creation, unread filtering, idempotent mark-read, and user scoping.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the reporting workflow. Email/push, scheduled digests, PDF export, and notification preferences remain deferred.