# HostHub Firestore Security Specification

## Data Invariants
1. A `/users/{userId}` document containing PII (`email`) is readable and writable only by its owning user (`request.auth.uid == userId`) or a verified admin (`isAdmin()`).
2. A non-admin user can NEVER self-assign `role: "admin"` or `role: "moderator"` during account creation or update.
3. `/users/{userId}/favorites/{listingId}` and `/users/{userId}/pointEvents/{eventId}` are strictly scoped to their parent owner (with admin read access to points).
4. `/reviews/{reviewId}` exposes no PII, requires authenticated creation where `user_id == request.auth.uid` and `1 <= rating <= 5`, and allows helpful count increments of `+1` only.
5. `/suggested_edits/{editId}` and `/state_requests/{requestId}` require `user_id == request.auth.uid` on create and restrict list/triage to staff (admin/moderator) or owner.
6. `/custom_listings/{listingId}` and `/settings/{settingId}` are publicly readable for directory search and writable exclusively by verified staff (admin/moderator).
7. All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all timestamps match `request.time`.

## Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Assigned Admin on Signup**: `POST /users/u1` with `{ uid: "u1", role: "admin", ... }` → DENIED.
2. **Role Escalation Update**: `PATCH /users/u1` by owner changing `{ role: "moderator" }` → DENIED.
3. **Cross-User PII Read**: `GET /users/u2` by signed-in user `u1` → DENIED.
4. **Blanket User List Scrape**: `LIST /users` by non-admin user `u1` → DENIED.
5. **Email Spoofing Admin**: Token with `email: "lethweifight@gmail.com"` and `email_verified: false` accessing `/users` → DENIED.
6. **Shadow Field Injection on User**: `POST /users/u1` with extra ghost field `{ isVerified: true }` → DENIED.
7. **ID Poisoning**: `POST /users/bad..id$script/favorites/x` → DENIED.
8. **Cross-User Favorite Write**: `POST /users/u2/favorites/l1` by `u1` → DENIED.
9. **Spoofed Review Author**: `POST /reviews/r1` with `user_id: "someone-else"` by `u1` → DENIED.
10. **Out-of-Range Rating / Oversized Comment**: `POST /reviews/r1` with `rating: 99` or 5KB comment → DENIED.
11. **Helpful Count Manipulation**: `PATCH /reviews/r1` setting `helpful_count: 9999` → DENIED.
12. **Non-Staff Directory Tampering**: `POST /custom_listings/x` or `PATCH /settings/ai_training` by regular user `u1` → DENIED.
