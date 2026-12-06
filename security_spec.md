# Security Specification & Payload-First Verification

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. Every PII-containing document (`/users/{userId}/private/profile`) is readable and writable exclusively by its owner (`isOwner(userId)`).
3. Every milestone under `/users/{userId}/goals/{goalId}/milestones/{milestoneId}` verifies the parent goal exists and is owned by `request.auth.uid` via `get(...)`.
4. All creates and updates pass strict `isValid[Entity]` schema validation (`hasAll`, `hasOnly`, type checks, string length bounds, numeric ranges) and server-timestamp checks (`request.time`).
5. Immutable fields (`ownerId`, `uid`, `goalId`, `createdAt`) cannot change on update.
6. Terminal states (`Task.status == 'Cancelled'`, `Goal.status == 'Archived'`) cannot be modified once reached.
7. List queries explicitly enforce `resource.data.ownerId == request.auth.uid` so security never depends solely on client query filters.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Task Create**: `ownerId: "other-user-uid"` while authenticated as `user-a`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` attempting to create a task.
3. **Shadow / Ghost Field Injection**: Task payload containing all valid fields plus `{ isAdmin: true }`.
4. **ID Poisoning (Oversized / Invalid Path ID)**: Document ID exceeding 128 chars or containing `$` / spaces (`tasks/bad id!`).
5. **Orphaned Milestone Write**: Creating a milestone under `/users/{uid}/goals/missing-goal/milestones/m1` where `missing-goal` does not exist.
6. **Client-Forged Timestamp**: Creating a task with a custom past `createdAt` instead of `request.time` (`serverTimestamp()`).
7. **Immutable Owner Tampering**: Updating a task with `{ ownerId: "attacker-uid" }`.
8. **Terminal State Mutation**: Attempting to update a task whose existing `status` is `'Cancelled'`.
9. **Value Poisoning (Type/Bounds Violation)**: Updating `Task.title` to a 500-character string or `estimatedHours: -5`.
10. **PII Cross-User Read**: Authenticated `user-b` attempting `get` on `/users/user-a/private/profile`.
11. **Unbounded Array Attack**: Creating a `Habit` with `completedDates` containing a non-string element or `> 366` entries.
12. **Unscoped List Query**: Attempting `list` on a collection where `resource.data.ownerId != request.auth.uid`.
