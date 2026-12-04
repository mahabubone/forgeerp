# EP-01 — Getting Started in Your Tenant

- **Duration target:** 6–8 min
- **Writer / reviewer / recorder / editor / publisher:** _assign in tracker_
- **Recording date / publish URL:** _blank_
- **Prerequisite episode:** EP-00
- **Client persona:** new client user and tenant administrator

## 1. Client outcome

A client can sign in, understand the navigation, find their organization context, update their profile/security, and see how read-only access is enforced. The tenant admin portion covers users and roles as a client feature.

## 2. Expected demo-tenant state

Seeded state. Admin and viewer accounts available. No changes required. Snapshot: `snapshot-EP-01.dump`.

## 3. Screens

- [Login](../../screens.md#1-login) — `screenshots/01-login.png`
- [Overview](../../screens.md#2-overview) — `screenshots/02-overview.png`
- [Email Settings](../../screens.md#26-email-settings) — `screenshots/26-email-settings.png`

## 4. Click path (recording script)

| Step | Click / action | Expected result | Say |
| ---- | -------------- | --------------- | --- |
| 1 | Open `/login`, show title card | Login screen | “This is where every client starts.” |
| 2 | Fill `admin@forgerp.local`, demo password, Sign in | Overview loads | “Your identity determines your workspace and permissions.” |
| 3 | Overview KPI cards and organization selector | Northstar Furniture Works selected | “KPIs and records are scoped to your active organization.” |
| 4 | Walk the left navigation groups | Catalog → Partners → Inventory → Procurement → Manufacturing → Sales → Finance → System | “The menu follows the operating lifecycle, not software modules.” |
| 5 | Open Settings → Security | Enroll authenticator button visible | “Client users can manage MFA and their own security.” Do not enroll on camera. |
| 6 | Open Settings → Email | Redacted provider info, delivery log | “Email settings are visible without secrets.” Do not change values. |
| 7 | Tenant admin: Settings → Users, then Roles | Lists of users and roles | “Administrators invite users and assign roles inside their tenant.” |
| 8 | Sign out; sign in as `viewer@forgerp.local` | Read-only overview | “A viewer sees the same navigation but cannot write.” |
| 9 | Try a create action in a list | No create control / backend rejects write | “Permissions are enforced by the server, not just hidden in the UI.” |
| 10 | Sign out, sign back in as admin for the next episode | Overview loads | “Switching personas is part of the demo, not a product feature.” |
| 11 | Caveat card | Display 5 seconds | Use standard card. |

## 5. Narration beats

- “You sign in once; your organization and permissions come from your membership.”
- “Navigation follows real work: master data, stock, buying, making, selling, accounting.”
- “Users and roles are managed by tenant administrators; viewers remain read-only.”

## 6. Must-say caveats

Standard caveat card. Add: “We are using seeded demo data; your own tenant starts with your organization setup.”

## 7. Pitfalls and recovery

| If this happens | Do this |
| --------------- | ------- |
| Viewer still shows create buttons | Confirm you signed in as `viewer@forgerp.local`, then check role assignment |
| Security page shows an existing MFA state | Do not modify; narrate that enrollment is optional |
| Email settings show secrets | Stop recording; redact before publishing |

## 8. Reset instructions

Sign in as admin after the viewer segment. No data changes were made.

## 9. Assets to capture

- [ ] Login and overview screenshots
- [ ] Screenshot of viewer list without create control
- [ ] Document number: none required

## 10. Chapters

```text
00:00 Welcome and what you need first
00:15 Signing in and your tenant context
01:20 Navigation tour
03:00 Profile, security and email
04:30 Users and roles for tenant admins
05:30 Read-only viewer demonstration
06:40 Scope notes and next episode
```
