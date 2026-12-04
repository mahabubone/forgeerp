# ForgeERP — Client-Facing Video Showcase Guide

> **Audience:** engineers and demo staff who prepare, record, edit, and publish the YouTube playlist.  
> **Scope:** client product usage only. Infrastructure, deployment, backups, CI, and internal security are **not** in the playlist.  
> **Basis:** approved [`../video-showcase-proposal.md`](../video-showcase-proposal.md).

---

## 1. What we are producing

An 11-episode YouTube playlist that walks a client from first login through every major business workspace. Each episode is short, standalone, and driven by a written runbook so nothing is missed.

Clients see **their tenant**: sign-in, navigation, master data, inventory, procurement, manufacturing, sales, finance, reporting, audit trail, and extended workspaces.

They do **not** see: cloud provisioning, terminal sessions, migrations, seeding, backups, CI, email infrastructure, or server configuration.

## 2. Start here

| Document | Use |
| -------- | --- |
| [`playlist-blueprint.md`](./playlist-blueprint.md) | Episode order, dependencies, duration, client question |
| [`recording-tracker.md`](./recording-tracker.md) | Status of every episode; the single source of truth |
| [`hosted-demo-tenant.md`](./hosted-demo-tenant.md) | Internal: prepare and reset the demo environment (never filmed) |
| [`episodes/`](./episodes/) | One runbook per episode — the recording script |
| [`templates/`](./templates/) | Runbook, description, chapters, caveat card, asset checklist |
| [`../screens.md`](../screens.md) | Screenshot pack referenced by every runbook |
| [`../README.md`](../README.md) | Demo deployment and presenter scripts |

## 3. Production workflow

1. **Assign owners** in the tracker for the episode: writer, reviewer, recorder, editor, publisher.
2. **Check prerequisites** — prior episode published and demo tenant snapshot verified.
3. **Rehearse the runbook** once in the hosted demo tenant. Tick off each click path.
4. **Prepare assets** — screenshots from `../screens.md`, final-state snapshot, caveat card.
5. **Record** at 1440×900 or 1920×1080, browser zoom 100%, no terminal visible.
6. **Edit** — trim pauses, insert chapter markers from the runbook, add the caveat card at the end.
7. **Caption** — English captions required; review names and numbers for accuracy.
8. **Publish unlisted** first; get reviewer sign-off in the tracker.
9. **Publish public**, add description, chapters, pinned comment, and links from the tracker.
10. **Update links** in `../README.md` and the root `README.md`.

An episode is not done until every tracker column is green.

## 4. Recording rules

- Use only the seeded demo organization and the listed demo accounts.
- Never show real credentials, customer data, or production URLs.
- Do not show the terminal, IDE, cloud console, or Docker.
- Point to concrete values in the demo data (order numbers, quantities, statuses) rather than describing them abstractly.
- Include the caveat card in every episode: statutory drafts are working papers only; bank feeds/cash pooling/advanced treasury/payroll are deferred.
- Show the read-only viewer in EP-1 to prove permissions are enforced.
- Keep narration focused on client value: what the user clicks, what happens, why it matters.

## 5. Naming and asset conventions

- Episode file: `EP-NN-short-title.md` in [`episodes/`](./episodes/).
- Raw video: `EP-NN-short-title-raw.mov/mp4`.
- Published title: `ForgeERP | <Episode title> | <short client outcome>`.
- Thumbnail: use the matching screenshot from `../screenshots/` plus the episode number.
- Chapters use the template in [`templates/chapter-template.md`](./templates/chapter-template.md).

## 6. Refresh policy

Re-record an episode when its workflow changes in a release. Run a quarterly check of all public links, captions, and caveat wording even without a release. Record the check date in the tracker.
