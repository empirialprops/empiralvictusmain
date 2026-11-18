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

## Checks

```sh
bun test
```
