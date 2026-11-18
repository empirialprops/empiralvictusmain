# Firebase Giveaway System

## What will be added
- A Giveaways navigation link, public live/upcoming/ended listings, detail pages, and a My Entries view that fit the existing EMPIRIAL design.
- Firebase Auth account linking with Discord, giveaway entry steps, social verification, manual proof submissions, and tournament registration.
- A Firebase-backed admin workspace for giveaway management, proof review, participant exports, DM status, and winner contact tasks.
- A server-picked spin wheel with audit history, winner confirmation, Discord messages, and email delivery.
- Firestore and Storage rules/indexes, Cloud Functions v2 in a separate Node.js TypeScript package, environment examples, admin-claim script, and deployment documentation.

## Safety and setup
- Keep the current Firebase project and existing TanStack app; do not replace either backend or alter established pages and branding.
- The browser never selects winners or writes protected entry/verification state. Cloud Functions validate user/admin claims and enforce duplicate-entry limits.
- Use placeholders only for Discord, email, YouTube, and Twitch settings. Missing YouTube/Twitch secrets use the requested manual-review fallback.
- No visual assets will be generated or modified. Use existing components and styling.
- The public Discord callback will be state-checked; linking an existing account must require an authenticated Firebase session.
- The Functions package targets Firebase Functions v2 on Node.js and deploys separately from the app's Cloudflare/TanStack runtime.

## Implementation order
1. Confirm the profile-data decision and map existing Firebase authentication behavior.
2. Add shared giveaway types, Firebase data helpers, and security/index configuration.
3. Build public listing/detail, entry verification and tournament flows, plus My Entries.
4. Build admin management, review queue, CSV export, DM log, and server-selected spin flow.
5. Implement Functions, placeholders, admin-claim helper, and deployment guide; run type, route, rules/function tests, and browser checks.

## Technical details
- Firestore collections: `giveaways`, per-giveaway `entries`, `socialVerifications`, `tournamentSubmissions`, `winners`, `spinAudit`, global `dmLogs`, plus existing `users/{uid}` for the required Discord profile fields.
- Callable Functions handle verified entry creation, manual review, admin edits, Discord membership checks, winner selection, DM and email jobs. A narrow OAuth callback exchanges Discord codes and returns a short-lived Firebase custom token.
- Rules limit giveaway reads to published states, entry/proof reads to owners and admins, and all protected writes to Functions. Storage paths separate banners from owner/admin-only proofs.
- Configuration examples contain variable names and safe placeholders only; never inspect or alter the existing `.env`.

## Not included
- Supplying credentials, deploying to Firebase, changing remote Firebase auth settings, or granting an admin claim to a real account.
- Inventing existing Firestore data or overwriting any Firebase configuration not present in the repository.