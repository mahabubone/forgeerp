# EP-09 — Dashboards, Notifications, and Audit Trail

- **Duration target:** 10–12 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-08
- **Client persona:** operations manager / reviewer

## 1. Client outcome

A client can monitor KPIs, work through notifications, and trace an action to the user and source document in the audit history.

## 2. Expected demo-tenant state

Posted documents from EP-05–EP-08 exist. Snapshot: `snapshot-EP-09.dump`.

## 3. Screens

- [Overview](../../screens.md#2-overview) — `screenshots/02-overview.png`
- [Finance Reports](../../screens.md#17-finance-reports) — `screenshots/17-finance-reports.png`
- [Notifications](../../screens.md#24-notifications) — `screenshots/24-notifications.png`
- [Audit History](../../screens.md#25-audit-history) — `screenshots/25-audit-history.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “After the work is done, how do we monitor and trace it?” |
| 2 | Overview KPI cards | Sales value, inventory value, open orders | “KPIs are calculated from posted records.” |
| 3 | Finance → Reports | Trial balance / P&L / inventory valuation | “Operational reports and financial statements share one ledger.” |
| 4 | System → Notifications | Notification list with unread items | “Business events create notifications for the people who need them.” |
| 5 | Mark one notification as read | Status changes | “Notifications are actionable, not just decorative.” |
| 6 | System → Audit History | Audit rows with actor and entity | “Every important action is attributed to a user.” |
| 7 | Filter audit by entity type (e.g., sales_order or invoice) | Filtered rows | “You can trace a record back to its source document and actor.” |
| 8 | Return to Overview | Recap screen | “Monitoring and traceability close the loop.” |
| 9 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “Dashboards answer ‘how are we doing’ without a separate reporting tool.”
- “Notifications surface events; audit history explains who did what.”
- “Traceability is built into the workflow, not bolted on.”

## 6. Must-say caveats

Standard caveat card. Add: “Audit history is read-only and attributed to the acting user.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Notification list is empty | Trigger a documented event in internal prep before recording |
| Audit filter shows no rows | Confirm the entity type exists in the demo tenant |

## 8. Reset instructions

Marking a notification read is a data change. Restore `snapshot-EP-09.dump` after recording.

## 9. Assets to capture

- [ ] Overview screenshot
- [ ] Notifications screenshot
- [ ] Audit filtered screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Business overview KPIs
02:00 Financial and operational reports
04:00 Notifications
06:00 Audit history and traceability
08:30 Recap and next episode
09:00 Scope notes
```
