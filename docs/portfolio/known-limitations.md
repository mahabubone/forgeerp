# Known Limitations

1. **Portfolio/demo release only.** Not certified, legally compliant or production-ready for paying customers. Fictional Northstar Furniture Works data only.
2. **Statutory filings** produce draft working papers with a placeholder reviewer and an explicit no-compliance-claim banner; no returns are submitted.
3. **Deferred modules:** bank feeds/consolidation/treasury (TRE-001), payroll and general SMS campaigns/notification workflows. The cloud profile adds only a narrow fictional payment-receipt SMS delivery log via the ESS GotiSMS simulator.
4. **Simulated external integrations:** local/CI payment, email and webhook callbacks are in-process. The cloud profile calls ESS mock simulator endpoints (PayStation hosted checkout, GotiSMS) and may use Brevo SMTP for real non-demo email; no real payment or SMS provider is contacted. In-memory rate limiting assumes a single API instance.
5. **Inventory valuation** replays stock movements for historical weighted-average valuation; serial/lot-level costing is not modeled.
6. **PDF invoice** includes organization/customer, line items and total, with browser print as the primary formatted export path.
7. **Scheduled report emails** send a concise summary template with report counts/content guidance, not attached CSV files.
8. **Consolidation** sums converted trial balances without intercompany eliminations.
9. **Demo reset** is implemented as starting a fresh isolated workspace; ending a session tears it down immediately, and expired workspaces are cleaned up automatically. There is no in-place reset of an active workspace.
10. **Cash-flow classification** derives classification heuristically from posted journal lines; multi-activity journals follow the first non-cash account type.
11. **Free-tier cloud runtime:** Render free web service sleeps when idle, which also pauses the embedded BullMQ worker; the web app shows a blocking animated wake dialog while `/api/v1/health/live` is unreachable and reopens it after mid-session network/502/503/504 failures; Neon/Redis free tiers may suspend or throttle; local-disk attachments are not persisted; cloud backups rely on Neon rather than the disabled local `pg_dump` worker job.
12. **Brevo SMTP in cloud demo:** real outgoing SMTP is allowed when explicitly configured (`EMAIL_PROVIDER=smtp`); `@demo.invalid`/`invalid.local` recipients remain simulated and no shared local accounts are seeded on the public database. Brevo sender verification and SMTP secret remain owner-configured.
13. **ESS external simulators:** PayStation IPNs are unsigned; safety relies on per-request callback tokens plus status-v2 cross-check. External mock service availability/state and rate limits are outside this repository; cloud smoke must be completed by the owner after deployment.
14. **Public deployment** is live on the free-tier cloud profile: **https://forgerp-demo.netlify.app** + **https://forgerp-api.onrender.com** (see [`cloud-deployment.md`](./cloud-deployment.md) for verification evidence and limits); the historical owner-gated VPS inputs remain in [`deployment.md`](./deployment.md).
