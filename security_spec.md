# STUDIO Security Specification (Phase 0)

## Data Invariants
1. `users/{userId}` documents contain PII (`email`) and custom profile avatars (`photoURL`). Only the authenticated owner (`request.auth.uid == userId` with verified email) can read, create, or update their own profile.
2. `userLibrary/{userId}` belongs strictly to `userId` and bounds arrays (`favoriteSongIds <= 100`, `followedArtistIds <= 100`, `history <= 30`, `savedTracks <= 100`).
3. `playlists/{playlistId}` can only be created/updated/deleted by its `ownerId == request.auth.uid`, and `allow list` strictly enforces `resource.data.ownerId == request.auth.uid`.
4. `authorialSongs/{songId}` public items (`visibility == 'public'`) are readable by anyone; `'private'` and `'studio'` songs are restricted to the author (`authorId == request.auth.uid`) or studio members.
5. `studios/{studioId}` is restricted to `ownerId == request.auth.uid` or `request.auth.uid in resource.data.memberUids`.
6. `reports/{reportId}` can only be created with `reporterId == request.auth.uid` and read by its reporter.
7. All document IDs are validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and all strings enforce `.size()` limits.
