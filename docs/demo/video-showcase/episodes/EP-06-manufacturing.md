# EP-06 — Manufacturing: BOM to Output

- **Duration target:** 10–12 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episodes:** EP-02, EP-04
- **Client persona:** production planner

## 1. Client outcome

A client can use an active bill of materials to run a work order, issue materials, reject an over-issue, record output, and see the resulting stock movement.

## 2. Expected demo-tenant state

Active BOM for `DEMO-DESK`; raw materials in `RAW` warehouse. Snapshot: `snapshot-EP-06.dump`.

## 3. Screens

- [Bills of Materials](../../screens.md#11-boms) — `screenshots/11-boms.png`
- [Work Orders](../../screens.md#12-work-orders) — `screenshots/12-work-orders.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Title card, sign in as admin | Overview | “Now we turn materials into finished goods.” |
| 2 | Manufacturing → Bills of Materials | BOM list with active status | “A BOM lists the inputs required for one finished product.” |
| 3 | Open the active BOM for `DEMO-DESK` | Component lines | “Only an active BOM can be used on a work order.” |
| 4 | Manufacturing → Work Orders; create order for `DEMO-DESK`, planned qty `2`, source/output `RAW` | New work order number | “The work order captures what to make and where.” |
| 5 | Open work order → Release → Start | Status advances | “Release and start are explicit steps, not status typing.” |
| 6 | Issue quantity `999999` | Error: insufficient available quantity | “Material issue is checked against real availability.” |
| 7 | Issue quantity `4` | Issue recorded, stock reduced | “The issued materials are traceable to this work order.” |
| 8 | Output quantity `2` → Record output | Finished goods added to stock | “Output posting creates the finished-goods movement.” |
| 9 | Inventory → Stock Movements | Movement lines referencing the work order | “Production effects are visible in the stock ledger.” |
| 10 | Caveat card | Display 5 seconds | Standard card. |

## 5. Narration beats

- “The BOM is the recipe; the work order is the production run.”
- “Over-issue is blocked because it would create impossible stock.”
- “Material issues and output both produce ledger entries you can trace.”

## 6. Must-say caveats

Standard caveat card. Add: “Printing uses the browser print/save-as-PDF flow; no server PDF archive is claimed.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| BOM is not active | Restore snapshot before recording |
| Over-issue succeeds | Stop, restore snapshot, re-run with exact quantity |
| Output warehouse shows no stock | Confirm output was recorded and posted |

## 8. Reset instructions

Restore `snapshot-EP-06.dump`.

## 9. Assets to capture

- [ ] BOM detail with component lines
- [ ] Over-issue error
- [ ] Work order after output
- [ ] Stock movement referencing the work order

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Bills of materials
02:00 Creating a work order
03:30 Release and start
05:00 Over-issue guard
06:30 Valid issue and output
08:30 Stock ledger result
10:00 Recap and next episode
10:30 Scope notes
```
