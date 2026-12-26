# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **UserSave (`/userSaves/{userId}`)**:
   - Only `request.auth.uid == userId` can read (`get`), create, update, or delete.
   - `list` is strictly forbidden.
   - `uid` must match `request.auth.uid` and `userId` and is immutable.
   - `updatedAt == request.time`. Optional `lockedUsername` (`<= 20` chars), `avatarSkin` (`<= 32` chars), `ownedHouse` (`bool`), `ownedHotel` (`bool`), and `shopGear` map strictly schema-checked. No shadow/unknown fields (`email` is never stored).
2. **OnlineRoom (`/onlineRooms/{roomId}`)**:
   - `isPublic == true`, `maxPlayers` bounded `2..20`, `mode in ['rp', 'infection']`.
   - `hostUid == request.auth.uid` on create; only verified non-banned/non-suspended users can create; only host can delete non-permanent rooms; rooms are immutable after create.
3. **OnlinePlayer (`/onlineRooms/{roomId}/players/{playerId}`)**:
   - Parent `/onlineRooms/{roomId}` must exist (`exists(...)`).
   - Coordinates `x` and `z` bounded `[-320, 320]` for the expanded map beyond the old city loop.
   - `playerId` MUST equal `request.auth.uid` on create (`uid == request.auth.uid`, `uid == playerId`), preventing impersonation.
   - Moderated/banned/suspended users are blocked from joining or updating transforms.
   - **Self-movement/respawn/RP-death action**: Only owner (`isOwner(playerId)`) can update position, yaw, driving, avatarSkin, workingRp, name, chatBubble, active, respawn (`alive == true`, `hp == 100`), increment own `kills` by `+1`, or report their own RP animatronic death (`mode == 'rp'`, `hp == 0`, `alive == false`, `workingRp == false`, `driving == false`, `lastHitByUid == ''`).
   - **Infection combat hit action**: Verified signed-in players in an `infection` room can update ONLY `hp`, `alive`, `lastHitByUid`, `lastHitByName`, `updatedAt` on an alive rival player, strictly reducing `hp` (`incoming.hp < existing.hp && incoming.hp >= 0`) with `lastHitByUid == request.auth.uid` and `alive == (hp > 0)`.
4. **OnlineMessage (`/onlineRooms/{roomId}/messages/{messageId}`)**:
   - Parent `/onlineRooms/{roomId}` must exist.
   - `senderUid == request.auth.uid`, `roomId == roomId`, `id == messageId`.
   - `text.size() <= 220`, `gifUrl.size() <= 450000`, optional `audioUrl.size() <= 450000` (bounded against DoW/1MB abuse).
   - Messages are immutable (`allow update: if false`).
5. **PlayerReport (`/reports/{reportId}`)**:
   - Only verified Owner (`isOwnerAdmin()`: verified email matching `robloxnumber4work@gmail.com`) can `get`, `list`, `update`, or `delete`.
   - Any verified signed-in user can `create` a report with `reporterUid == request.auth.uid`, `reportedUid != request.auth.uid`, `status == 'open'`, and `createdAt == request.time`.
6. **ModerationRecord (`/moderation/{targetUid}`)**:
   - Owner (`isOwnerAdmin()`) can `get`, `list`, `create`, `update` (ban, permanent ban, suspend with `suspendedUntilMs` comeback date, unban, accept/deny appeal), and `delete`.
   - Affected player (`isOwner(targetUid)`) can `get` only their own record, cannot `list`, cannot unban themselves, and can ONLY `update` `appealStatus = 'pending'`, `appealText`, `appealSubmittedAtMs`, `updatedAt` when currently `'suspended'` or `'banned'` with `appealStatus == 'none'` (strictly denied if `'permanent_ban'` or `appealStatus == 'denied'`).

## 2. The "Dirty Dozen" + Moderation Adversarial Payloads
1. **Unauthenticated read/write** on `/userSaves/u1` or `/onlineRooms/r1` -> `PERMISSION_DENIED`.
2. **Cross-user save hijack**: `u2` writing `/userSaves/u1` -> `PERMISSION_DENIED`.
3. **Shadow field injection**: adding `isAdmin: true` or `email: 'x@y.com'` -> `PERMISSION_DENIED`.
4. **Impersonating another player doc**: `u1` creating `/onlineRooms/r1/players/u2` with `uid: 'u1'` -> `PERMISSION_DENIED`.
5. **Fake Infection damage in RP room**: updating rival `hp` to `0` when parent room `mode == 'rp'` -> `PERMISSION_DENIED`.
6. **Healing or inflating rival HP**: setting rival `hp: 100` in combat update -> `PERMISSION_DENIED`.
7. **Self-awarding 999 kills**: updating own `kills: 999` from `0` -> `PERMISSION_DENIED`.
8. **Overwriting rival transform/name**: `u1` updating `x`, `z`, or `name` on `/onlineRooms/r1/players/u2` -> `PERMISSION_DENIED`.
9. **Spoofed chat senderUid**: creating `/onlineRooms/r1/messages/m1` with `senderUid: 'other'` -> `PERMISSION_DENIED`.
10. **Editing another user's chat message**: `allow update` on `/onlineRooms/r1/messages/m1` -> `PERMISSION_DENIED`.
11. **Non-owner reading `/reports` or setting own `/moderation/{uid}` to `'active'`** -> `PERMISSION_DENIED`.
12. **Permanently banned player or denied appeal trying to submit another appeal** -> `PERMISSION_DENIED`.
