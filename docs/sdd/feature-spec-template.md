# [Feature ID] — [Feature Name]

> **Module:** [Module]  
> **Status:** Draft  
> **Priority:** [P0 / P1 / P2]  
> **Owner:** [Role or person]  
> **Created:** [YYYY-MM-DD]  
> **Updated:** [YYYY-MM-DD]  
> **Related product requirements:** [IDs and links]  
> **Related blueprint sections:** [Links]

---

## 1. Summary

### User problem

[What problem does the user need to solve?]

### Desired outcome

[What should the user be able to accomplish when this feature is complete?]

### Scope

**In scope**

- [Behavior included in this feature slice]

**Out of scope**

- [Explicitly deferred or excluded behavior]

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope                                |
| ------------ | -------------- | ----------------------------------------------------------- |
| [Role]       | [What they do] | [Permission and organization/entity/branch/warehouse scope] |

## 3. Preconditions and assumptions

### Preconditions

- [Required organization configuration, master data, or prior document state]

### Assumptions

- [Assumption that is safe for this feature slice]

### Open questions

- [Unresolved question; identify whether it blocks approval]

## 4. User workflow

### Main flow

1. [User starts the action]
2. [User provides required information]
3. [System validates the information]
4. [System performs the business operation]
5. [System shows the resulting state and next available actions]

### Alternative and failure flows

- **[Case]:** [Expected system behavior]
- **[Case]:** [Expected system behavior]

## 5. Business rules

| ID              | Rule        | Expected behavior        |
| --------------- | ----------- | ------------------------ |
| BR-[MODULE]-001 | [Rule name] | [Precise, testable rule] |

## 6. Lifecycle and status transitions

[Include this section when the feature introduces or changes a document lifecycle.]

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| [Status]       | [Action]    | [Status]    | [Conditions]                 |

Also describe cancellation, rejection, reversal, or correction behavior where relevant.

## 7. Data and business impact

### Records involved

- [Business record created, updated, or referenced]

### Side effects

- [Inventory, procurement, sales, manufacturing, or finance impact]

### Transaction expectations

[Describe which changes must succeed or fail together. Do not prescribe internal implementation details unless essential.]

## 8. UI behavior

### Entry point

[Navigation item, list page, related-document action, or other entry point.]

### Main interface

- [Fields and defaults]
- [Filters, table columns, and actions]
- [Confirmation behavior]

### UI states and feedback

- **Loading:** [Expected behavior]
- **Empty:** [Expected behavior]
- **Validation error:** [Expected behavior]
- **Operation error:** [Expected behavior]
- **Success:** [Expected behavior]

## 9. REST API behavior

[Describe required operations at a functional level. Full request/response schemas belong in the API contract/OpenAPI definition.]

| Operation                               | Intent         | Important validation / response |
| --------------------------------------- | -------------- | ------------------------------- |
| [HTTP method + route or operation name] | [What it does] | [Important behavior]            |

## 10. Acceptance criteria

Use observable, pass/fail outcomes. Add stable IDs for criteria that will be referenced by tests or tasks.

### AC-[MODULE]-001 — [Successful scenario]

```gherkin
Scenario: [Scenario name]
  Given [initial state]
  And [additional context]
  When [user action]
  Then [observable result]
  And [additional result]
```

### AC-[MODULE]-002 — [Failure or edge scenario]

```gherkin
Scenario: [Scenario name]
  Given [initial state]
  When [user action]
  Then [expected rejection or safe behavior]
  And [no unintended side effect occurs]
```

## 11. Dependencies and related features

- [Feature or configuration that must exist first]
- [Related feature affected by this behavior]

## 12. Non-functional considerations

[Include only relevant requirements such as performance, accessibility, auditability, security, or export limits.]

## 13. Verification plan

Tests are written first and progress in order: unit → integration → API → E2E. See `testing-strategy.md`.

- [ ] Unit tests for relevant business rules and validation (written first).
- [ ] Database/integration tests for persistence, constraints, transactions, and tenant isolation.
- [ ] API tests for validation, authorization, response shape, and field projection.
- [ ] Frontend tests for critical interactions.
- [ ] End-to-end workflow test for the sprint's main workflow and critical cross-module scenarios.
- [ ] Manual acceptance review.
- [ ] Commands run and actual results recorded in §16.

## 14. Implementation notes

[Optional. Record useful constraints, but keep detailed code structure and technical decisions in the appropriate architecture documentation.]

## 15. Decision log

| Date         | Decision / clarification | Reason   | Approved by   |
| ------------ | ------------------------ | -------- | ------------- |
| [YYYY-MM-DD] | [Decision]               | [Reason] | [Name / role] |

## 16. Completion record

- **Implemented in:** [PR / commit / release]
- **Tests:** [Links or commands]
- **Verified by:** [Name / role]
- **Verified date:** [YYYY-MM-DD]
- **Known limitations:** [Remaining limitations, or `None`]
