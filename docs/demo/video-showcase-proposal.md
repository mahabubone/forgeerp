# ForgeERP — Client-Facing “Schedule a Demo” Video Showcase Proposal

> **Status:** Approved — production docs authorized  
> **Created:** 2026-12-04  
> **Revised:** 2026-12-04 — scope changed to client-only SaaS usage; deployment/internal work moved to a non-published appendix  
> **Related:** [`README.md`](./README.md), [`screens.md`](./screens.md), [`../product-blueprint.md`](../product-blueprint.md), [`../operations/acceptance-walkthrough.md`](../operations/acceptance-walkthrough.md)

---

## 1. Purpose

ForgeERP is delivered as a multi-tenant SaaS. The public YouTube playlist is for **clients and prospective clients who will use the application**, not for engineers. Every episode answers one client question: “How do I do my work in ForgeERP?”

The playlist serves three jobs:

1. **Self-serve evaluation** — a prospect can learn the product without booking a call.
2. **Demo booking support** — staff link a visitor to the exact workflow episode before or after a booked demo.
3. **Consistent onboarding** — new client teams can follow the same A–Z path after signup.

Out of scope for the playlist: cloud provisioning, installation, migrations, seeding, backups, email infrastructure, CI, and internal security configuration. Those belong in the internal preparation appendix below and are never recorded for publication.

## 2. Proposed deliverables

| Deliverable | Published? | Description |
| ----------- | ---------- | ----------- |
| Showcase guide | Internal | How to prepare the hosted demo tenant, record, edit, caption, and publish |
| Playlist blueprint | Internal | Episode order, titles, durations, dependencies, naming and chapter conventions |
| Episode runbooks | Internal | Exact click path, narration beats, expected results, reset steps, and caveats |
| Hosted demo tenant runbook | Internal appendix | Prepare/reset the provider-agnostic VM and demo tenant; never filmed |
| Recording tracker | Internal | Status, owner, dates, links, blockers, publish readiness |
| Script templates | Internal | Intro/outro, chapter markers, YouTube description, pinned-comment links |
| Asset checklist | Internal | Screenshots, short CLI/reference clips, final-state snapshots |
| Caveat card | Reused on screen | Approved wording for deferred scope and unsupported claims |

## 3. Playlist blueprint (proposed 11 client-facing episodes)

| # | Working title | Duration | Depends on |
| - | ------------- | -------- | ---------- |
| 0 | Welcome to ForgeERP — what this playlist covers | 2–3 min | — |
| 1 | Getting started in your tenant: sign in, navigation, profile | 6–8 min | 0 |
| 2 | Set up your catalog: products, units, categories | 8–10 min | 1 |
| 3 | Manage customers and suppliers | 8–10 min | 2 |
| 4 | Warehouses, stock, reservations, and transfers | 10–12 min | 2, 3 |
| 5 | Procurement: requisition → purchase order → receipt → bill | 12–15 min | 4 |
| 6 | Manufacturing: BOM → work order → material issue → output | 10–12 min | 2, 4 |
| 7 | Sales: quotation → order → delivery → invoice | 12–15 min | 3, 4 |
| 8 | Finance: receipts, journals, and financial reports | 12–15 min | 5, 7 |
| 9 | Reports, dashboards, notifications, and audit trail | 10–12 min | 8 |
| 10 | Extended workspaces: CRM, HRM, assets, consolidation, statutory drafts | 12–15 min | 9 |

Approximate total runtime: **1 hour 50 minutes**. Each episode opens with a 10-second “what you need first” card and ends with the same caveat card and a link to the next episode.

### Why these episodes

They follow a client’s real adoption order: identity → master data → stock → buying → making → selling → accounting → insight → extended workspaces. No episode shows infrastructure.

## 4. Episode runbook template

Each episode gets one internal runbook using this structure:

```markdown
# EP-07 — Sales fulfillment (client workflow)

- Duration target / owner / recording date / publish link
- Client persona (e.g., sales manager) and prerequisite episode
- Expected demo-tenant state before recording
- Screen list (links to docs/demo/screens.md)
- Click-by-click path with expected results
- Narration beats (3–5 sentences focused on client value)
- Data values to point at (order number, quantity, status)
- "Must say" caveats for this episode
- Pitfalls and recovery if a step fails
- Reset instructions to return the demo tenant to its starting state
- Assets to capture (screenshots, final state)
- Chapter markers with timestamps
```

This is the mechanism that prevents missed steps: the runbook is the recording script, the tracker records completion, and the demo-tenant snapshot guarantees a repeatable starting point.

## 5. Hosted demo tenant — internal appendix only

A single provider-agnostic Linux VM hosts the demo deployment. It is prepared by engineers using the approved stack and the existing staging guide; it is never shown in the published playlist.

- Node.js 24+, pnpm 12+, Docker for PostgreSQL/Redis/Mailpit.
- Application started with repository pnpm scripts; no Kubernetes, no application containers, no new managed services.
- Environment values supplied outside source control; default bootstrap password replaced before any recording.
- Snapshot/database dump taken before each episode so recording can restart from a known state.
- Real customer data and real credentials are never used in the demo tenant.

This satisfies the chosen provider-agnostic VM approach without putting infrastructure content in front of clients.

## 6. Recording tracker (internal)

One row per episode:

| Field | Purpose |
| ----- | ------- |
| Episode ID / title / owner | Ownership and lookup |
| Script status | Draft / reviewed / approved |
| Demo-tenant status | Snapshot ready / verified |
| Recorded date / raw file | Production tracking |
| Edit status / captions / thumbnail | Post-production tracking |
| Chapter markers / description / pinned comment | Publish checklist |
| Published URL / date | Final state |
| Blockers / notes | What stopped progress and why |

Publishing gate: an episode is “done” only when the script is reviewed, the tenant snapshot is verified, recording is edited, captions are added, description/chapters are published, the caveat card is present, and the link is added to the demo guide and README.

## 7. Quality and safety rules

- Show only the client’s view of a tenant; no terminal, infrastructure, or internal admin screens.
- Never display real credentials, customer data, or production connection strings.
- Use only the seeded demo organization; reset between episodes.
- Repeat the caveat card: statutory output is **draft working papers only**, no compliance claim; bank feeds, cash pooling, advanced treasury, and payroll are deferred.
- Show a read-only client user in at least one episode to demonstrate permission boundaries.
- Record at 1440×900 or 1920×1080; browser zoom 100%; terminal never visible.
- Each description links to the matching screenshot page and the acceptance walkthrough.

## 8. Decisions already made

| Decision | Choice |
| -------- | ------ |
| Audience | Clients/prospects only; no internal episodes in the playlist |
| Cloud target | Provider-agnostic Linux VM, used only for internal preparation |
| Episode count | 11 client-facing episodes |
| Language/voice | English narration with captions |
| Publishing | Unlisted review first, then public after sign-off |

## 9. Decisions recorded

1. **Named owners** — left blank in the tracker; assign before each episode is recorded.
2. **Tenant admin content** — folded into EP-1 as “your workspace and access,” not a standalone episode.
3. **Localization** — English first; Bangla captions deferred.
4. **Refresh cadence** — re-record on major release plus a quarterly check.
5. **Approval** — user approved the revised client-only proposal on 2026-12-04.

## 10. Definition of done

- Proposal approved; owners named and hosted demo tenant prepared.
- Showcase guide, playlist blueprint, all episode runbooks, tracker, and templates written.
- Each runbook rehearsed once in the hosted demo tenant before recording.
- All episodes recorded, edited, captioned, published, and linked from `docs/demo/README.md` and the root README.
- Tracker shows every episode complete with published URL and review date.
- No internal deployment, infrastructure, or secret-bearing screen appears in any published episode.
