# Security Specification: Ubuntu Folder Manager

## 1. Data Invariants
1. Every document in `users`, `folders`, `files`, and `activity` is strictly private to its owner (`ownerId == request.auth.uid`).
2. `request.auth.token.email_verified == true` is mandatory for all write operations.
3. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
4. `parentId` on folders and `folderId` on files use `""` (empty string) to represent the root Home directory; non-empty values must match an existing folder ID owned by the same user when creating a nested item (preventing cross-user orphaned references).
5. `ownerId` and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on update must equal `request.time`.
6. No client can inject shadow/unknown fields (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on every action-based update).
7. Every string field enforces strict `.size()` bounds; `sizeBytes` and `iconSize` enforce numeric ranges.
8. `activity` logs are append-only by the owner (no updates allowed; delete allowed only by owner for clearing history).
9. No PII (`email`, `phone`, `address`) is stored in Firestore documents; email stays strictly inside Firebase Auth.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user read**: User B attempts `get /folders/userA_folder` -> DENIED.
2. **Owner spoofing on create**: User A creates `/files/f1` with `ownerId: "userB"` -> DENIED.
3. **Unverified email write**: User A with `email_verified: false` attempts `create /folders/f2` -> DENIED.
4. **Shadow/Ghost field on create**: User A creates `/folders/f3` with extra field `isAdmin: true` -> DENIED.
5. **Shadow/Ghost field on update**: User A updates `/files/f1` with extra field `verified: true` -> DENIED.
6. **Immutable ownerId hijack**: User A updates `/folders/f1` changing `ownerId` -> DENIED.
7. **Forged timestamp**: User A creates `/files/f2` with client-supplied `createdAt: "2020-01-01"` -> DENIED.
8. **ID Poisoning**: User A attempts `create /folders/${"a".repeat(200)}` -> DENIED.
9. **Value Poisoning**: User A updates `/folders/f1` setting `name` to a 500-char string -> DENIED.
10. **Invalid enum**: User A creates `/folders/f4` with `iconKey: "malware"` -> DENIED.
11. **Blanket list scraping**: User B executes `list /files` without `where('ownerId', '==', userB)` -> DENIED.
12. **Activity log tampering**: User A attempts `update /activity/a1` to rewrite history -> DENIED.
