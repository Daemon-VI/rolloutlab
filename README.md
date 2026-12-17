# RolloutLab

Release a feature to a few users first, expand gradually, and switch it off instantly without redeploying.

![Rollout preview showing which sample users a change would add](docs/screenshots/rollout.png)

## The problem

Releasing a feature to everyone at once means a bug also reaches everyone at once. RolloutLab stores each feature's on/off rules outside the application code, so a team can start at 10%, watch for problems, and either expand or turn the feature off.

## Features

- Create, edit and delete feature flags
- Percentage rollout that is stable: a user keeps the same result, and raising the percentage never removes anyone
- Always-on list for testers
- One-click switch that turns a feature off for everyone
- Preview of 100 sample users, showing who a change adds or removes before it is saved
- Evaluation API that returns the decision and the reason for it
- Change history for every flag: who changed what, when, with before and after values
- Sample shop at `/shop` that uses the API like a separate app and falls back safely if it fails
- Protection against two people overwriting each other's edits

![List of feature flags](docs/screenshots/flags.png)

### See it work

1. Open `/shop` and choose `user-002`. They get the classic checkout.
2. In a second tab, sign in and raise **New checkout** to 50%.
3. The shop switches to the new checkout within a few seconds, without a reload.

| Flag off for this shopper | Flag on for this shopper |
|---|---|
| ![Classic three-step checkout](docs/screenshots/shop-classic.png) | ![New one-page checkout](docs/screenshots/shop-new.png) |

## Technologies

MongoDB with Mongoose, Express 5, React 19 with Vite, Node.js, TypeScript, Zod, Vitest and Supertest.

## Run it

You need Node.js 24 or newer.

### Quick demo, no database needed

```
npm install
npm run demo
```

Open http://localhost:4000 and sign in with `demo@example.com` / `demo-password`. The first run downloads a temporary MongoDB, so it takes longer. Data disappears when you stop it.

### With your own MongoDB

Changes use transactions, so MongoDB must be a replica set. A MongoDB Atlas cluster works.

1. Copy `server/.env.example` to `server/.env` and fill in the values.
2. Run `npm install`, then `npm run seed -w server` to create the admin user and sample flags.
3. Run `npm run dev:server` and `npm run dev:client` in two terminals.
4. Open http://localhost:5173.

### Checks

```
npm test
npm run typecheck
```

The tests run against a real temporary MongoDB, not a mock.

## Architecture

```
React app  ->  Express routes  ->  services  ->  Mongoose models  ->  MongoDB
                     |
                     +->  domain/evaluate.ts (rollout rules, no database or HTTP)
```

| Folder | Responsibility |
|---|---|
| `server/src/domain` | The decision rules, as pure functions |
| `server/src/routes` | URLs, input validation and responses |
| `server/src/services` | Database work and transactions |
| `server/src/middleware` | Sign-in check and one central error handler |
| `client/src` | Pages, components and the API client |

### How a decision is made

The first matching rule wins:

1. The flag is off: **off** for everyone.
2. The user is on the always-on list: **on**.
3. `SHA-256(flagKey + ":" + userId)` gives the user a bucket from 0 to 99. The feature is **on** if the bucket is below the rollout percentage.

### API

| Method and path | Sign-in | Purpose |
|---|---|---|
| `POST /api/auth/login` | No | Get a token |
| `POST /api/evaluate` | No | Decide for one user: `{ flagKey, userId }` |
| `GET, POST /api/flags` | Yes | List or create flags |
| `GET, PATCH, DELETE /api/flags/:key` | Yes | Read, change or delete a flag. `PATCH` needs the current `version` in the body, `DELETE` needs `?version=` |
| `GET /api/flags/:key/history` | Yes | Latest 100 changes |
| `POST /api/simulate` | Yes | Preview unsaved rules for many users |

Errors always look like `{ "error": { "code", "message", "fields" } }`; `fields` appears only for validation errors.

## Known limitations

- Every signed-in user is an admin; there are no roles.
- The evaluation API is public, so anyone who knows a flag key can query it. It is rate limited.
- Rate limits are kept in memory, so they are per server instance and reset on restart.
- Deleting a flag and creating it again restarts its version at 1, so an editor left open on the old flag is not detected.
- Each evaluation reads the flag from MongoDB; there is no cache.

## AI development experience

See [the Code0 log](docs/CODE0_LOG.md).
