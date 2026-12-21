# Quick start

In about two minutes you will have the frontend running on `http://localhost:5173` against a local
backend. To deploy to a server, see [docs/how-to/deploy.md](../how-to/deploy.md).

## Prerequisites

- **Node.js 22+.** The full `npm run build` also builds the docs site, which needs 22.
- **A running DARE backend** on `http://localhost:8000`. Use a matching revision of the
  [GT backend](https://github.com/gt-ospo/gt-dare-backend) for GT-DARE, or the
  [CMU backend](https://github.com/cmudco/dare-backend/) for upstream DARE.

## 1. Clone the repo

For GT-DARE, use the [GT frontend fork](https://github.com/gt-ospo/gt-dare-frontend).
Pair the frontend with the [GT backend fork](https://github.com/gt-ospo/gt-dare-backend).
Use `main` for a production candidate or `dev` in both forks for development once available.
Check the deployed revisions in the release report when reproducing an issue on the live site.

```bash
git clone --branch main https://github.com/gt-ospo/gt-dare-frontend.git
cd gt-dare-frontend
```

For the original CMU upstream without GT-specific changes, use:

```bash
git clone https://github.com/cmudco/dare-frontend.git
cd dare-frontend
```

## 2. Install dependencies

```bash
npm install
```

`npm ci` also works and installs exactly what `package-lock.json` pins.

## 3. Configure the environment

The defaults point at a backend on `http://localhost:8000`.

```bash
cp .env.example .env
```

If your backend runs elsewhere, set `VITE_DJANGO_BACKEND_URL` in `.env`; REST and Socket.IO both
use it.
[docs/reference/configuration.md](../reference/configuration.md) lists every variable.

## 4. Start the dev server

```bash
npm run dev
```

## Verify

Open `http://localhost:5173` and sign in. The page hot-reloads when you save a file.

## Scripts

| Command                                | What it does                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`                          | Vite dev server on port 5173                                                          |
| `npm run app:build`                    | `tsc -b` and `vite build` into `dist/`; the real type check                           |
| `npm run build`                        | `app:build`, then builds `docs-site/` and copies it into `dist/docs` and `dist/_next` |
| `npm run preview`                      | Serve the built `dist/` locally                                                       |
| `npm run lint`                         | ESLint over the repo, failing on any warning                                          |
| `npm run docs:sync`                    | Copy these docs and `../dare-backend/docs` into `docs-site/content/docs`              |
| `node scripts/test-ensemble-state.mjs` | The ensemble reducer test (`node:test`)                                               |
| `node scripts/test-auth-session.mjs`   | Session tests: renewal, retry, sign-out and account switches (`node:test`)            |

Do not run `npm run format`: it rewrites every file in the repo. Format the files you changed with
`npx prettier --write <files>`.

## Troubleshooting

- **The UI loads but shows empty state or auth errors.** The backend is not reachable. Check it
  answers on `http://localhost:8000` and that `VITE_DJANGO_BACKEND_URL` points at it.
- **Chat never streams.** Check the `/socket.io/` request to the backend in the browser's network
  panel. A failed handshake or a CORS rejection leaves the Vite log looking clean.
- **`/docs` returns the app instead of the docs.** The dev server serves the docs from
  `docs-site/out`, which exists only after `npm run build` (or `npm run docs:build`).
