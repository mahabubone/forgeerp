# REP-002 — Incoming stock, notifications, activity, and print

> **Module:** Reporting / Platform  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §11.3, §15, §14.4, §6.10

---

## 1. Summary

Close the remaining P0 reporting and platform gaps: incoming quantity, notification triggers and unread badge, document activity panels, and print-friendly views.

### Scope

- **Incoming quantity:** compute from open purchase orders/transfers; display separately and never include in on-hand/available.
- **Notifications:** create for approval required, material shortage, low stock, overdue invoice/receipt, and reversal; shell unread badge.
- **Activity panels:** show audit entries on document detail pages using AUDIT-001.
- **Print-friendly views:** print CSS for key documents (orders, receipts, invoices, bills).

### Out of scope

- Email/push/digest delivery.
- User notification preferences.
- PDF generation (deferred).

## 2. Actors and access

| Actor | Responsibility | Permission |
| ----- | -------------- | ---------- |
| All users | View own notifications and permitted activity | Module view permissions |
| System | Create notifications | Server-side |

## 3. Business rules

| ID | Rule |
| -- | ---- |
| BR-REP-002-001 | Incoming MUST NOT be added to on-hand or available. |
| BR-REP-002-002 | Notification links MUST pass normal access checks. |
| BR-REP-002-003 | Activity panels MUST show only records the user may view. |
| BR-REP-002-004 | Print views MUST show the same business data as the screen. |
| BR-REP-002-005 | All data MUST be organization scoped. |

## 4. Acceptance criteria

- Open PO for 10 with 0 received shows incoming 10 and on-hand unchanged.
- Low stock creates a notification; unread badge increments; mark read decrements.
- Document detail shows activity entries.
- Print view of an order shows header, lines, totals.

## 5. Verification plan (test-first)

1. Unit: incoming calculation, unread count, print label helpers.
2. Integration: incoming from PO, notification dedupe, activity scoping.
3. API: permissions, response shapes.
4. E2E: PO → incoming display → low-stock notification → activity panel → print view.

## 6. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 7. Completion record

- **Implemented in:** REP-002 gap-closure slice
- **Tests:** gap-reporting integration (incoming, low-stock notification) + Playwright stock overview
- **Verified date:** 2026-12-01