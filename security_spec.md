# Synora Security Specification (Phase 0)

## Data Invariants
1. `users/{userId}` documents contain PII (`email`) and custom profile avatars (`photoURL`). Only the authenticated owner (`request.auth.uid == userId` with verified email) can read, create, or update their own profile; `list` is forbidden.
2. `userLibrary/{userId}` belongs strictly to `userId` and bounds arrays (`favoriteSongIds <= 100`, `followedArtistIds <= 100`, `history <= 30`, `savedTracks <= 100`, `preferences <= 20 keys`).
3. `playlists/{playlistId}` can only be created/updated/deleted by its `ownerId == request.auth.uid` (or Studio Editors/Admins when `studioId` is set), and `update` prevents attaching an unauthorized `studioId`.
4. `authorialSongs/{songId}` public items (`visibility == 'public'`) are readable by anyone; `'private'` songs are restricted to the author; `'studio'` songs are restricted to the author and verified members of `sharedStudioId`.
5. `studios/{studioId}` is restricted to `ownerId == request.auth.uid` or `request.auth.uid in resource.data.memberUids`, enforcing RBAC tiers (`admin`, `editor`, `viewer`) and bounded array/string sizes across `members` (up to 50), `invites`, `sessions` (up to 50), `notes`, and `chat`.
6. `studioInvites/{inviteId}` requires cryptographic tokens (`>= 32` chars) for shareable link `get`, restricts `list` to inviter/recipient/Studio members, enforces mutual batch atomicity (`getAfter`) when accepting, and restricts `declined` to the verified email recipient.
7. `reports/{reportId}` can only be created with `reporterId == request.auth.uid`, supports `'missing_song'` requests, and can only be read by its reporter.
8. `playbackSync/{userId}` belongs strictly to the authenticated owner (`request.auth.uid == userId`), forbids `list`, bounds device registries (`devices <= 12`, `revokedDevices <= 20`) and queue arrays (`queueSongIds <= 100`, `queueSnapshots <= 50`), and enforces string/numeric bounds on playback state and session policy (`sessionMode in ['multi', 'single']`).
9. All document IDs are validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and all strings and lists enforce `.size()` limits.
