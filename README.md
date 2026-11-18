# Empirial Property Hub

EMPIRIAL helps traders compare prop firms, evaluation challenges, offers, payouts, trading platforms, and reviews.

## Development

Install dependencies and start the app:

```sh
bun install
bun run dev
```

The app uses TanStack Start, React, TypeScript, and Tailwind CSS. Its existing Firebase project provides authentication, Firestore records, and file storage; this clone does not replace those services with a Lovable Cloud database.

Configure these existing Firebase client variables in your local environment or deployment settings:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

`VITE_GOOGLE_SHEETS_WEBHOOK_URL` optionally enables the source app's Google Sheets sync. The code repository does not include live Firestore records, Firebase security rules, or Firebase Storage files.

## Giveaways and tournaments

The giveaway experience uses the existing Firebase project. It adds public giveaway pages, a signed-in user's entry list, and claim-protected giveaway administration. Entry writes, social verification decisions, moderation, winner selection, and notifications run in Firebase Functions; the giveaway UI does not write protected entry or review records directly. Winner names remain in a separate restricted collection until the giveaway's scheduled close.

### App settings

Copy the root `.env.example` to the local app environment and fill the public Firebase web settings from the existing Firebase app configuration. `VITE_DISCORD_AUTH_FUNCTION_URL` is the deployed `discordAuth` HTTPS function URL; it is **not** the Discord OAuth callback. In the Discord developer settings, set the OAuth redirect URI to the exact deployed function URL shown in `DISCORD_REDIRECT_URI` below.

### Functions settings

Install and check the separate Node 22 package from `functions/`:

```sh
cd functions
npm install
npm test
npm run deploy
```

Set `SITE_URL` to the allowed site origins (comma-separated when multiple), and configure the required Discord client ID, client secret, callback URI, bot token, and Discord server ID. Configure `RESEND_API_KEY` and `EMAIL_FROM` to enable optional winner email; the draw and confirmation work without email configured. Deploy the optional email function after setting these values to send or retry a winner email. Do not put production secrets in committed files. Use Firebase Secret Manager for deployed secrets; `functions/.env.example` is only for local emulator setup.

YouTube and Twitch OAuth are optional. Keep `YOUTUBE_OAUTH_ENABLED` and `TWITCH_OAUTH_ENABLED` false until each provider's client ID, secret, callback URL, and API access are configured. In that state, those tasks offer manual proof review instead. The callback URLs must match `GOOGLE_SOCIAL_REDIRECT_URI` and `TWITCH_SOCIAL_REDIRECT_URI` exactly and point to the deployed `socialAuthYoutube` and `socialAuthTwitch` functions.

### Deploy and security rules

Do not deploy the included `firestore.rules` or `storage.rules` as a replacement for the live project's rules. The original rules were not supplied. Review and merge the giveaway matches into the existing project rules first, including the existing app's collections and Storage paths. Likewise, review `firestore.indexes.json` against the existing project's indexes before applying it. The Firebase CLI config intentionally does not map these example rule files for automatic replacement.

The `npm run deploy` command deploys only the giveaway core functions; it leaves the optional YouTube, Twitch, and email functions out until their providers are configured. Firebase will ask for the required Discord bot and OAuth client secrets during the first core deployment. To enable email alone, run `npm run deploy:email` from `functions/`. To enable YouTube and Twitch, run `npm run deploy:social` after configuring both providers. When all optional providers are ready, `npm run deploy:optional` deploys all three optional functions. Test sign-in, entry, proof uploads, and administrator permissions in the Firebase emulators before production use. The first giveaway administrator must be granted the `admin` custom claim once by a trusted project operator; the callable admin management function cannot bootstrap the first administrator by itself. The local `npm run set-admin -- <firebase-auth-uid>` helper uses Application Default Credentials for that one-time step.

The spin wheel animates the winner selected on the server using cryptographic randomness. The browser animation is presentational and cannot change or choose the result.

## Checks

```sh
oj typecheck -b --noEmit
bun run test
```
