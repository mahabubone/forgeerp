# EP-10 — Extended Workspaces

- **Duration target:** 12–15 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-09
- **Client persona:** business owner / department lead

## 1. Client outcome

A client can see the supporting workspaces around the core cycle: customer relationships, employees, fixed assets, group consolidation, and statutory draft working papers.

## 2. Expected demo-tenant state

Seeded CRM, HRM, asset, consolidation, and statutory data. Snapshot: `snapshot-EP-10.dump`. No saves on camera.

## 3. Screens

- [Customer 360](../../screens.md#19-customer-360) — `screenshots/19-customer-360.png`
- [Employees](../../screens.md#20-employees) — `screenshots/20-employees.png`
- [Fixed Assets](../../screens.md#21-fixed-assets) — `screenshots/21-fixed-assets.png`
- [Consolidation](../../screens.md#22-consolidation) — `screenshots/22-consolidation.png`
- [Statutory Drafts](../../screens.md#23-statutory-drafts) — `screenshots/23-statutory-drafts.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “Beyond the core cycle, these workspaces support the wider business.” |
| 2 | CRM → Customer 360 | Customer list and 360 view | “Contacts and activities add relationship context to the transactions we saw earlier.” |
| 3 | HRM → Employees | Employee list | “Employee master data is available for operational context. Payroll is not included.” |
| 4 | Assets → Fixed Assets | Asset list with cost/depreciation fields | “Assets carry cost and depreciation information; no statutory tax-depreciation engine is claimed.” |
| 5 | Treasury → Consolidation | Consolidation groups | “Group consolidation reads from member organizations.” |
| 6 | Compliance → Statutory Drafts | Draft list with no-compliance banner | “These are draft working papers from posted journals.” |
| 7 | Generate a draft for a period, then open Evidence | Evidence lines and reconciliation | “Evidence shows source journals and reconciles to the draft total.” |
| 8 | Show the banner and reviewer status | Banner visible | “Internal review does not authorize a filing and is not a compliance claim.” |
| 9 | Download the CSV working paper | CSV file downloads | “The CSV is for reviewer working papers, not a statutory return.” |
| 10 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “The extended workspaces sit alongside the core ERP workflow, not in separate systems.”
- “Customer 360 connects relationships to transactions.”
- “Statutory output is evidence-backed working paper only.”

## 6. Must-say caveats

Standard caveat card. Add: “Payroll, bank feeds, cash pooling, and advanced treasury are deferred. Statutory output is not a filed return.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Draft already reviewed | Restore `snapshot-EP-10.dump` before generating |
| Evidence does not reconcile | Regenerate the draft from posted journals |
| CSV download is blocked | Check browser download permissions in internal prep |

## 8. Reset instructions

Generating a statutory draft and downloading a CSV changes tenant state. Restore `snapshot-EP-10.dump` after recording.

## 9. Assets to capture

- [ ] Customer 360 screenshot
- [ ] Employees and Fixed Assets screenshots
- [ ] Statutory draft with banner
- [ ] Evidence reconciliation screenshot

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Customer 360
02:15 Employees
03:45 Fixed assets
05:15 Consolidation
06:45 Statutory draft working papers
09:00 Evidence and CSV export
11:00 Recap and next episode
11:30 Scope notes
```
