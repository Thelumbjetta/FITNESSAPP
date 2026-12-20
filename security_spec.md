# Security Specification — Stride & Still

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}`, `/users/{userId}/workouts/{workoutId}`, and `/users/{userId}/moods/{moodId}` belongs strictly to the authenticated user whose `request.auth.uid` matches `{userId}` AND `data.userId`.
2. **Email Verification on Writes**: All write operations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`.
3. **No Shadow Fields**: Every `create` verifies exact `hasAll` and `hasOnly` keys matching `firebase-blueprint.json`. Every `update` is wrapped by `isValid[Entity](incoming())` and uses `incoming().diff(existing()).affectedKeys().hasOnly([...])`.
4. **Immutable Fields**: `userId` and `createdAt` can never be changed after document creation.
5. **Server Timestamps**: `createdAt` must equal `request.time` on `create`. `updatedAt` must equal `request.time` on `create` and `update`.
6. **Strict Bounds & Allowlists**:
   - All string IDs match `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
   - Dates match `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` and length `== 10`.
   - Numeric ratings (`moodScore`, `energyScore`, `stressScore`, `feelingAfter`) are numbers between `1` and `5`.
   - Mood `factors` array has size `<= 8` and `.hasOnly(['sleep','work','exercise','social','outdoors','nutrition','recovery','screen_time'])`.
7. **Zero Blanket Reads**: No `allow list: if isSignedIn();`. List queries strictly verify `request.auth.uid == userId && resource.data.userId == request.auth.uid`.
8. **PII Isolation**: Email addresses, phone numbers, and street addresses are never stored inside Firestore documents.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `GET /users/userA`.
2. **Cross-user workout list**: User B attempts `LIST /users/userA/workouts`.
3. **Identity spoofing on workout create**: User A creates `/users/userA/workouts/w1` with `userId: "userB"`.
4. **Unverified email write**: Unverified token (`email_verified: false`) creates `/users/userA/moods/m1`.
5. **Shadow field injection on create**: User A creates `/users/userA/workouts/w1` with extra field `isAdmin: true`.
6. **Shadow field injection on update**: User A updates `/users/userA/moods/m1` adding `verified: true`.
7. **Immortal field tamper**: User A updates `/users/userA/workouts/w1` changing `userId` or `createdAt`.
8. **Forged client timestamp**: User A creates `/users/userA/moods/m1` with a past `createdAt` instead of `serverTimestamp()`.
9. **ID poisoning**: User A creates `/users/userA/workouts/bad id with spaces!` or >128 char ID.
10. **Value poisoning on update**: User A updates `moodScore` to `"great"` (string) or `99` (out of range `1..5`).
11. **Oversized journal note**: User A creates a mood entry with `note.length === 5000` (max `1000`).
12. **Arbitrary factor injection**: User A creates a mood entry with `factors: ["hacking"]` outside allowlist.
