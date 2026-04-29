# Compass — Plan, Focus, Sync

A self-hosted personal productivity workspace built around energy-aware
scheduling. Compass treats your workday as a sequence of energy windows
(deep work, review, comms, wrap-up) and matches tasks to the windows where
you're most likely to do them well.

- **Energy-aware planner.** Tasks carry an energy level. The replanner
  schedules each one inside a window that matches.
- **Pomodoro timer + focus log.** Track real focus minutes, not just
  intentions.
- **Outlook calendar sync.** Optional. Real meetings show up as busy
  blocks the planner respects.
- **Everything is persisted.** Categories, projects, tasks, energy
  windows, view filters, theme — all live in SQLite. Nothing important is
  in-memory only.

## Quick start (local development)

```bash
git clone https://github.com/<you>/compass.git
cd compass
npm install
npm run dev
```

Open <http://localhost:5000>. The first run seeds sample data into
`./data.db`; the second run sees existing data and skips seeding.

To start fresh: delete `data.db` (and the `data.db-shm` / `data.db-wal`
companions) and re-run `npm run dev`.

## Production build

```bash
npm run build
NODE_ENV=production node dist/index.cjs
```

Or use the included DigitalOcean deploy scripts — see
[`deploy/README.md`](./deploy/README.md) for a step-by-step walkthrough
that gets you to a $6/month droplet with HTTPS and daily backups in under
ten minutes.

## Tech stack

- **Frontend:** React 18, Vite, Tailwind CSS v3, shadcn/ui, wouter
  (hash routing), TanStack Query v5
- **Backend:** Express, Drizzle ORM, better-sqlite3 (WAL mode)
- **Schema:** `shared/schema.ts` is the source of truth, shared between
  client and server via Drizzle's type inference
- **Build:** A single `npm run build` produces both `dist/index.cjs`
  (server) and `dist/public/` (client). The server in production serves
  the SPA from disk.

## Project layout

```
compass/
├── client/             React app (Vite-built)
│   └── src/
│       ├── components/    Shared UI components
│       ├── lib/           API hooks, theme, queryClient, types
│       └── pages/         Today, Tasks, Calendar, Reports, Settings, …
├── server/             Express + Drizzle backend
│   ├── index.ts          Entry point — handles SIGTERM, mounts routes
│   ├── routes.ts         All HTTP endpoints
│   ├── storage.ts        DB connection + CRUD methods
│   ├── seed.ts           Per-table independent seeders
│   └── scheduler.ts      Energy-aware replan algorithm
├── shared/
│   └── schema.ts         Drizzle table definitions + Zod insert schemas
├── scripts/
│   └── smoke-test.ts     Hits every public API
├── deploy/             DigitalOcean deployment scripts
└── .github/workflows/  CI: typecheck + build on push/PR
```

## API surface

All endpoints live under `/api`. Responses are JSON.

| Method | Path                          | Purpose                            |
| ------ | ----------------------------- | ---------------------------------- |
| GET    | `/api/health`                 | Service status                     |
| GET    | `/api/categories`             | List categories                    |
| POST   | `/api/categories`             | Create category                    |
| PATCH  | `/api/categories/:id`         | Update category                    |
| DELETE | `/api/categories/:id`         | Delete category                    |
| GET    | `/api/projects`               | List projects                      |
| POST   | `/api/projects`               | Create project                     |
| GET    | `/api/tasks`                  | List tasks                         |
| POST   | `/api/tasks`                  | Create task                        |
| PATCH  | `/api/tasks/:id`              | Update task                        |
| DELETE | `/api/tasks/:id`              | Delete task                        |
| GET    | `/api/settings`               | Read singleton settings            |
| PATCH  | `/api/settings`               | Update settings (whitelisted keys) |
| GET    | `/api/energy-windows`         | List energy windows                |
| POST   | `/api/energy-windows`         | Create energy window               |
| PATCH  | `/api/energy-windows/:id`     | Update energy window               |
| DELETE | `/api/energy-windows/:id`     | Delete energy window               |
| GET    | `/api/view-state`             | Persisted UI filter state          |
| PATCH  | `/api/view-state`             | Update view state                  |
| GET    | `/api/routines`               | Recurring routines                 |
| POST   | `/api/routines`               | Create routine                     |
| GET    | `/api/focus-sessions`         | List focus sessions                |
| POST   | `/api/focus-sessions`         | Log a focus session                |
| POST   | `/api/plan/replan`            | Re-plan a day                      |
| POST   | `/api/admin/reset-seed`       | Wipe + re-seed samples             |
| POST   | `/api/admin/clear-data`       | Wipe everything                    |

## Environment variables

See [`.env.example`](./.env.example). The defaults work for local
development; production deploys should set `NODE_ENV=production`,
`DATABASE_URL`, and any Outlook credentials.

## Smoke test

After a build:

```bash
node dist/index.cjs &        # start server
sleep 2
npx tsx scripts/smoke-test.ts
```

Exits 0 on success.

## License

[MIT](./LICENSE) © 2026 Compass contributors

## Acknowledgements

Built with shadcn/ui, Drizzle, Vite, and React Query — open-source giants
without which this project wouldn't exist.
