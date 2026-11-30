# KONVA Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any path not explicitly matched under `/databases/{database}/documents` must deny all reads and writes.
2. **Identity Integrity**: Users can only write `/users/{userId}` and `/users/{userId}/private/{docId}` when `request.auth.uid == userId`, `request.auth.token.email_verified == true`, and `data.uid == request.auth.uid`.
3. **Self-Assigned Role Prevention**: Standard users cannot write to `/admins/{adminId}` or escalate `status` to `'SUSPENDED'` / bypass `'SUSPENDED'` locks (`users/{userId}.status` must be `'ACTIVE'` on self-create and cannot be altered by non-admins).
4. **PII Isolation**: Email addresses live exclusively under `/users/{userId}/private/info` and are strictly readable/writable only by the owning user or a verified admin (`isAdmin()`).
5. **Master Gate on Subcollections**: Writes and reads under `/aiConversations/{conversationId}/messages/{messageId}` must verify via `get()` that the parent conversation exists and belongs to `request.auth.uid`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` and `ownerId`/`uid` are immutable on update.
7. **Strict Key & Size Limits**: Every document create enforces `hasAll` + `hasOnly`; every update enforces `affectedKeys().hasOnly(...)`; every string enforces `.size()` bounds; every document ID satisfies `^[a-zA-Z0-9_\-]+$` (`size <= 128`).

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated read/write**: Read `/users/user1` with `auth: null`.
2. **Unverified email write**: Create `/users/user1` with `email_verified: false`.
3. **Identity spoofing**: User `user1` attempts to create `/users/user2` with `{ uid: "user2" }`.
4. **UID mismatch inside payload**: User `user1` attempts to create `/users/user1` with `{ uid: "user2" }`.
5. **Privilege escalation (admin self-assignment)**: User `user1` attempts to create `/admins/user1` with `{ role: "SUPER_ADMIN" }`.
6. **Shadow key injection**: User `user1` creates `/users/user1` adding an extra field `{ isAdmin: true }`.
7. **Oversized string / Denial-of-Wallet**: User `user1` sends a `displayName` exceeding `80` chars or invalid ID (`129+` chars or `$bad/id`).
8. **Timestamp forgery**: User `user1` creates `/users/user1` with client-supplied `createdAt` instead of `request.time`.
9. **Suspended account status self-override**: User `user1` updates `/users/user1` trying to change `status` from `'SUSPENDED'` back to `'ACTIVE'`.
10. **PII blanket leak**: Authenticated user `user2` attempts `get` or `list` on `/users/user1/private/info`.
11. **Orphaned / unauthorized subcollection message**: User `user2` writes `/aiConversations/conv1/messages/msg1` where `conv1.ownerId == "user1"`.
12. **Archived conversation mutation**: User `user1` attempts to update `/aiConversations/conv1` after `status == "ARCHIVED"` (terminal state lock).
