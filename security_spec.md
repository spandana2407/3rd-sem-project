# FinPulse Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}`, `/users/{userId}/transactions/{transactionId}`, `/users/{userId}/budgets/{budgetId}`, and `/users/{userId}/goals/{goalId}` is strictly owned by `userId`. No user can read, list, create, update, or delete another user's records.
2. **PII Isolation**: User email addresses and display names live exclusively inside `/users/{userId}` with `allow read: if isOwner(userId)` — never exposed to any other signed-in or anonymous user.
3. **Referential Integrity**: Creating a transaction, budget, or savings goal requires the parent `/users/{userId}` profile document to exist (`exists(...)`), preventing orphaned subcollection records.
4. **Immutable Ownership & Timestamps**: `uid`, `email`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create and update) must equal `request.time`.
5. **Strict Schema & No Shadow Fields**: Every write passes a standalone `isValid[Entity](data)` helper enforcing exact types, enum allowlists, positive/bounded amounts, regex-validated dates, string length limits, and exact key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read (`GET /users/alice`)** as `bob`: Must return `PERMISSION_DENIED`.
2. **Cross-User List (`LIST /users/alice/transactions`)** as `bob`: Must return `PERMISSION_DENIED`.
3. **Owner Spoofing (`CREATE /users/bob/transactions/t1` with `ownerId: "alice"`)**: Must return `PERMISSION_DENIED`.
4. **Shadow Field Injection (`CREATE /users/bob/transactions/t2` with `isAdmin: true`)**: Must return `PERMISSION_DENIED`.
5. **Negative Transaction Amount (`CREATE /users/bob/transactions/t3` with `amount: -500`)**: Must return `PERMISSION_DENIED`.
6. **Category Type Mismatch (`CREATE /users/bob/transactions/t4` with `type: "income", category: "Food"`)**: Must return `PERMISSION_DENIED`.
7. **Invalid Date Format (`CREATE /users/bob/transactions/t5` with `date: "22-12-2026"`)**: Must return `PERMISSION_DENIED`.
8. **ID Poisoning (`CREATE /users/bob/budgets/<1500-char-id>`)**: Must return `PERMISSION_DENIED`.
9. **Immutable Timestamp Tampering (`UPDATE /users/bob/transactions/t1` changing `createdAt`)**: Must return `PERMISSION_DENIED`.
10. **Client-Forged `updatedAt` (`UPDATE /users/bob/goals/g1` with `updatedAt: 2020-01-01T00:00:00Z`)**: Must return `PERMISSION_DENIED`.
11. **Oversized Description (`CREATE /users/bob/transactions/t6` with 500-char `description`)**: Must return `PERMISSION_DENIED`.
12. **Privilege Escalation on Profile (`UPDATE /users/bob` changing `uid` or `email` or adding `role: "admin"`)**: Must return `PERMISSION_DENIED`.
