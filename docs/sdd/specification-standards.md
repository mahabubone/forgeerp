# Specification Writing Standards

> Rules for writing useful, testable ForgeERP feature specifications without over-documenting the implementation.

## 1. Write for shared understanding

A feature specification should let a product-minded reviewer, developer, and tester understand the same expected behavior.

Prefer precise business language over implementation jargon. Describe what the user does, what the system checks, what changes, and what the user sees afterward.

A specification is not:

- A copy of the product roadmap.
- A database schema dump.
- A class-by-class implementation plan.
- A list of API endpoints without business context.
- A test file written in prose.
- A promise to implement future capabilities.

## 2. Keep scope explicit

Every spec should say what is in scope and what is not.

Use exclusions to prevent accidental scope expansion. For example, a first goods receipt feature might support partial receipts but explicitly defer quality inspection workflows and supplier invoice matching.

Do not describe deferred features in a way that makes them appear implemented or required for the current slice.

## 3. Describe workflows as observable steps

For each main flow, identify:

1. Who starts the action.
2. Where they start it.
3. What information they provide.
4. What the system validates.
5. What records or statuses change.
6. What result the user sees.
7. What happens if the action fails.

Use a numbered sequence for ordinary workflows. Add a diagram only when it clarifies branching or multiple roles.

## 4. Write business rules so they can be tested

A business rule should express a condition and its expected consequence.

Weak:

> The system should handle stock correctly.

Better:

> The system MUST reject a stock issue when the requested quantity exceeds the available quantity, unless the organization has explicitly enabled negative stock for that transaction type.

For a rule that depends on configuration, specify the configuration and default behavior.

## 5. Define statuses and transitions carefully

For any document with a lifecycle:

- List the allowed statuses.
- Define which user action causes each transition.
- Identify who is allowed to perform it.
- Define the conditions that must be true.
- Identify whether the transition has irreversible or downstream effects.
- Describe cancellation, rejection, and correction behavior.

Do not expose arbitrary status editing as a substitute for workflow actions.

Example:

| Current status | Action  | Next status | Preconditions                            |
| -------------- | ------- | ----------- | ---------------------------------------- |
| Draft          | Submit  | Submitted   | Required header and line data are valid  |
| Submitted      | Approve | Approved    | Actor has approval permission            |
| Approved       | Confirm | Confirmed   | Commercial and availability checks pass  |
| Draft          | Cancel  | Cancelled   | Document has no posted downstream effect |

This is an illustrative pattern. Each feature must define its own actual states and transitions.

## 6. Specify permissions in business terms

For each important action, state:

- Which permission is needed.
- Whether the action is limited by organization, legal entity, branch, or warehouse.
- Whether a user may act on a record they created.
- Whether approval authority has a limit or separation-of-duties rule.

The backend is authoritative for access control. Hiding a button in the UI is not authorization.

## 7. Specify data impact and transaction boundaries

Do not repeat the complete database design in a feature spec. Identify the important records and effects instead.

For a multi-step business action, state which changes must succeed or fail together.

Examples:

- Posting a stock receipt must not create a movement without updating the corresponding stock balance.
- Confirming an order and reserving stock must not leave the order confirmed if the required reservation fails.
- Posting a journal entry must not leave a partially written entry.

The implementation should use appropriate PostgreSQL transactions and constraints for these invariants. A spec does not need to prescribe internal transaction code.

## 8. Write acceptance criteria with observable outcomes

Use numbered criteria with stable IDs where useful. Each criterion should be pass/fail verifiable.

Recommended format:

```gherkin
Scenario: Reject a stock issue above available quantity
  Given a warehouse has 8 units available for a product
  When a user attempts to issue 10 units
  Then the system rejects the issue
  And no stock movement is posted
  And the user sees an insufficient-stock message
```

Use Given/When/Then for important business scenarios. A concise bullet is fine for simple presentation behavior.

Include both successful and failure cases for risky operations.

## 9. Cover the right edge cases

Consider relevant cases such as:

- Missing or inactive master data.
- Duplicate submissions.
- Invalid status transitions.
- Concurrent edits or stock operations.
- Partial quantities.
- Rounding and decimal precision.
- Date and accounting-period boundaries.
- Unauthorized actions.
- Cross-organization record access.
- Failed downstream operations.
- Cancellation or correction after posting.

Not every feature needs every case. Include the ones that materially affect its correctness.

## 10. Keep UI requirements behavior-focused

Describe the page or interaction in terms of:

- Entry point and user goal.
- Key fields and defaults.
- Required and optional inputs.
- Table filters and actions.
- Loading, empty, success, and error states.
- Confirmation for destructive or irreversible actions.
- Feedback after save, submit, approve, post, or cancel.

Do not hard-code every pixel or spacing value into feature specs. Shared visual styling belongs to the customized shadcn-based design system.

## 11. Keep REST API notes functional

A feature spec may identify the required API operations and important contract behavior, but the full API contract belongs in API documentation or the implementation's OpenAPI definition.

Specify:

- Operation intent.
- Important input fields.
- Important response information.
- Validation and authorization errors.
- Idempotency or duplicate-submit behavior where necessary.

Avoid duplicating every request and response property in the product spec and feature spec.

## 12. Use stable terminology

Use the terms in [`../product-blueprint.md`](../product-blueprint.md) consistently. In particular, distinguish:

- Customer from supplier.
- Purchase order from goods receipt and supplier invoice.
- Sales order from delivery and sales invoice.
- On-hand from reserved and available stock.
- Raw material from semi-finished and finished goods.
- Draft from approved, confirmed, and posted documents.
- Organization from legal entity, branch, and warehouse.

If a term changes, update the product vocabulary and affected specs.

## 13. Avoid unnecessary technical prescriptions

Unless a technical decision is essential to the feature's behavior, do not prescribe:

- A new service or deployment unit.
- An event broker or distributed messaging pattern.
- A specific repository abstraction.
- A new framework or library.
- Premature caching or background processing.
- Internal class and file names.

Use the agreed NestJS + REST + Drizzle + PostgreSQL monolith and React + TanStack + customized shadcn UI baseline. Record broader technical decisions in architecture documentation when needed.

## 14. Spec quality checklist

Before review, ask:

- Can a new team member explain the user problem after reading it?
- Is the exact implementation slice clear?
- Are the normal flow and important failure cases described?
- Can a tester determine whether each acceptance criterion passes?
- Are permissions and organization scopes clear?
- Are inventory and finance side effects explicit where applicable?
- Is it clear what is deliberately deferred?
- Does it avoid duplicating other source-of-truth documents?
- Is it consistent with the agreed product and architecture baselines?
- Are the required unit, integration, API, and E2E test levels identified, with tests written before implementation?
