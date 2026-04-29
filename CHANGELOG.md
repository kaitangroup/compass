# Changelog

All notable changes to Compass are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-04-29

First production release. Every piece of state and configuration is now
sourced from the SQLite database via REST APIs.

### Added

- **`energy_windows` table** — fully editable from the Settings → Daily rhythm
  tab. Replaces the hardcoded deep/review/comms/wrapup time ranges that used
  to live in `settings`.
- **`view_state` table** — persists Tasks page filters and Calendar view/anchor
  across sessions and devices.
- **Theme preference in DB** — `settings.theme` (`light` | `dark` | `system`).
  Replaces the matchMedia-only theme detection.
- **Sidebar collapse + default landing page** — both stored in `settings`.
- **`/api/health` endpoint** — returns service status, version, uptime, and
  database connectivity for monitoring.
- **`/api/admin/reset-seed`** — wipes all data and re-seeds samples.
- **`/api/admin/clear-data`** — wipes all data without re-seeding.
- **Settings → Advanced tab** — surface health info and danger-zone actions.
- **Per-table independent seeding** — categories, energy windows, routines,
  settings defaults, projects/tasks, and focus sessions each seed only when
  their own table is empty. User deletions are never reverted by re-seeding.
- **WAL-mode SQLite** with `PRAGMA synchronous=NORMAL` and `foreign_keys=ON`.
- **Graceful shutdown** — SIGTERM/SIGINT close the HTTP server and the DB
  connection cleanly, with a 10-second force-exit safety timer.
- **DigitalOcean deployment scripts** — `deploy/` folder with provision.sh,
  deploy.sh, systemd unit, nginx template, daily backup script, and update
  script. Fully documented in `deploy/README.md`.
- **Smoke test** — `scripts/smoke-test.ts` exercises every public API.
- **CI workflow** — install + typecheck + build on every push and PR.

### Changed

- **Pages refactored to read from DB** — `today.tsx` reads energy bands from
  `/api/energy-windows`. `tasks.tsx` reads filters from `/api/view-state`.
  `calendar.tsx` persists view/anchor in `/api/view-state`. No more in-memory
  defaults.
- **Server port and DB path** — now configurable via `PORT` and
  `DATABASE_URL` environment variables.
- **Settings PATCH whitelist** — only known columns can be updated through
  the API.

### Fixed

- Theme no longer flickers on initial load when `system` is the preference.
- Calendar anchor now survives page refresh.
