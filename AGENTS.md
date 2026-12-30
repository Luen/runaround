# AGENTS.md

Living instructions for coding agents working on this repository. Not a human README (see `README.md`).

**Maintain this file.** After any change that would mislead a future agent, update AGENTS.md in the same PR: add only concise, still-true facts; delete stale, redundant, or one-off history. Prefer pointing at source files over copying them. User chat instructions override this file.

## Project

Townsville virtual races ([runaround.com.au](https://runaround.com.au)). SvelteKit 3 + Svelte 5 (runes) + TypeScript 6, `@sveltejs/adapter-node` (Docker) or `@sveltejs/adapter-vercel` when `VERCEL=1` (selected in `vite.config.ts` via `sveltekit()` — Kit 3 no longer reads `svelte.config.js`), Tailwind 4, Drizzle + Postgres (PostGIS image; course geometry is JSON LineString in JS), Better Auth (exact pin in `package.json`) generic OAuth (Strava; accounts keyed by `providerId`+`accountId` — `account.issuer` is legacy/nullable after the 1.7.3+ cleanup), MapLibre, Zod, Vitest, Playwright. Runtime is Node 24 LTS (`Dockerfile`, `.nvmrc`, `package.json` `engines`). App and worker share `src/lib/server` except the worker must not import `$app/*`: the DB client (`src/lib/server/db/index.ts`) is `$app`-free and `assertDatabaseConfigured()` fails fast at runtime (not build) when `POSTGRES_URL` is missing. Keep TypeScript 6 until Kit/`svelte-check` fully support TS 7 as the primary `typescript` package.

**DB URL:** Production (Vercel/Supabase) must set `POSTGRES_URL` (pooled). Optional fallback `POSTGRES_URL_NON_POOLING` for direct/migrate. Resolution lives in `src/lib/server/db/postgres-url.ts` (used by runtime and `drizzle.config.ts`). Do not use `DATABASE_URL`.

Product: admins create Road/Trail races with GPX; runners log in with an email magic link by default (when `MAGIC_LINK_ENABLED=true` + Cloudflare email env; Better Auth `src/lib/server/magic-link.ts`; hashed single-use tokens, 15 min; sent inline from the web app, the one exception to worker-only email) or with Strava; Strava/Garmin are optional activity connections afterwards. GPS (+ optional Strava segment) matching; **race-window** and **overall** leaderboards; Cloudflare Email Sending from the **worker** only (rank improvement, not drops; race-end place; newsletter). Canonical race URLs: `/races/:id` (legacy segment ids).

## Commands

```bash
cp .env.template .env   # then fill values; never commit .env
pnpm run db:start
pnpm run db:migrate
pnpm run migrate:legacy  # idempotent; needs data/legacy/database.json
pnpm run dev             # web
pnpm run worker          # sync, match, email
pnpm run check
pnpm run test:unit -- --run
pnpm exec playwright test     # builds + preview
```

Docker (local): `docker compose up --build` (`db`, `web` on 4008, `worker`). `Dockerfile` and `compose.yaml` set `BODY_SIZE_LIMIT=5M` because adapter-node defaults to 512 KB but runner uploads allow 4 MB (#247); Vercel functions already accept 4.5 MB.

## Deploy / release

- **Primary:** Vercel (adapter-vercel when `VERCEL=1`). Staging tracks `develop`; production tracks `main`.
- **Optional self-host:** GHCR image `ghcr.io/luen/runaround` via `.github/workflows/docker-release.yml` (tag `v*` / dispatch / nightly call). Use `compose.ghcr.yml` with a **remote** `POSTGRES_URL` (no bundled Postgres). Same image runs `web` (migrate + `node build`) and `worker` (`tsx src/worker/index.ts`).
- **Nightly deps:** `.github/workflows/nightly-minor-deps-release.yml` is scheduled from `develop` (default branch) but checks out `main`. It loads `scripts/nightly-release-check.mjs` / `scripts/nightlyRelease.mjs` from the workflow commit when `main` lags. Runs in-major `npm-check-updates` (3-day cooldown), reformats with the updated Prettier (its minor releases can change output), then opens a short-lived PR to `main` and merges it (Protect production requires PRs; user-owned repos cannot bypass with the built-in Actions app). On shipping changes it patch-tags + GitHub Release + GHCR. Decision rules: `scripts/nightlyRelease.mjs`. Dependabot still opens review PRs to `develop`.

## Conventions

- Svelte 5 runes only. Validate `.svelte` with the Svelte MCP autofixer before finishing UI work.
- `git mv` when relocating tracked assets so history is preserved; do not copy-then-delete binaries.
- Static site files live in `static/` (SvelteKit): `robots.txt`, `humans.txt`, `llms.txt`, `ads.txt`, `manifest.webmanifest`, `icons/`. Dynamic sitemap is `src/routes/sitemap.xml`. HTML and `Link` headers advertise `llms.txt` (`rel=describedby`) per the [llms.txt](https://llmstxt.org/) spec.
- PWA (#261): installable via `static/manifest.webmanifest` + icons; `src/service-worker/` caches build/static assets only (network-first for pages; never caches `/api`, `/login`, `/me`, `/admin`). Auto-registered by Kit; root layout calls `registration.update()` on `afterNavigate`. Offline race matching / push are out of scope.
- Matching: `src/lib/matching.ts` (road 25 m / trail 60 m buffer, ~85% coverage). Attempts are only recorded when the run's `startedAt` is inside the race window (`inRaceWindow`); the overall board accumulates imports, not out-of-window runs. A run with no `time` stream is never timed (`timedPointsFromStreams`). Rank email only when `notified_rank` exists and the new place is strictly better.
- Auth/admin: outside `dev`, `BETTER_AUTH_SECRET` is required (no committed fallback). Admin is never granted from the self-asserted onboarding email — provision it with `pnpm run grant-admin` (uses `ADMIN_EMAILS`).
- Drafts: `races.status === 'draft'` is hidden from `/races`, the race page, `gpx` and `course.json` (admins still preview) and the worker never force-closes one.
- Strava API base URL: use `STRAVA_API_BASE_URL` (`src/lib/server/strava.ts`), never a hardcoded host. Strava will move to `https://v3.api.strava.com` in 2027; do not switch until they confirm it is live (`api-v3.strava.com` was withdrawn).
- Strava sync: `stravaFetch` throws on 5xx so the worker retries; the webhook turns `delete` into a `delete_activity` job that removes the activity and its attempts only after Strava confirms a 404 with the owner's token (events are unsigned); the worker requeues `running` jobs whose lease (`run_at`) is older than 15 min.
- Race status: stored `races.status` is advanced by the worker (`refreshRaceStatuses` in `sync.ts`); every read path derives from the clock with `effectiveRaceStatus` (`matching.ts`, keeps `draft`) so pages are correct without the worker.
- Strava sync (#225): `poll_activities` backfills incrementally (`listActivities(..., after)` watermark = newest stored **Strava** activity); a daily `full_rescan` re-reads history so new races can match older runs. `upsertAndMatchActivity` skips the detail/stream calls for runs outside every published race window (they cannot match) to stay inside Strava's rate limit. Activity and athlete ids go through `stravaId` (`src/lib/strava-id.ts`), which prefers `id_str`; the webhook body is parsed losslessly because webhook ids have no `id_str` (#298). Self-rescheduling jobs (`race_end`, `poll_activities`, `full_rescan`) go through `scheduleRecurringJob`, which no-ops when one is already pending, so restarts don't multiply chains. The webhook path fetches each activity once (`syncActivityById`; `upsertAndMatchActivity` reuses a detailed payload instead of calling `getActivity` twice).
- SEO: per-page `<Seo />` in `src/lib/components/Seo.svelte` (title, description, canonical, Open Graph, Twitter, optional JSON-LD). JSON-LD is emitted with `jsonLdScript` (`src/lib/seo.ts`) — a literal `<script>{...}` body ships verbatim in Svelte. Site origin from `ORIGIN` env via root `+layout.server.ts`.
- Calendars (#171): `/calendar.ics` is the public subscription feed and `/races/:slug/calendar.ics` is one race; both are generated by `src/lib/calendar.ts` (UTC timestamps, Brisbane `VTIMEZONE`, RFC 5545 escaping/folding). Drafts stay private. `/races` and race pages expose Apple/Outlook, webcal and Google add-by-URL links.
- Vercel Web Analytics + Speed Insights: both `injectAnalytics` / `injectSpeedInsights` live in `src/routes/+layout.ts` (no keys needed for basic setup).
- Prefer relative imports in modules the worker loads (`src/worker`, `src/lib/server/sync.ts`, etc.).
- MapLibre: pass plain deep-cloned GeoJSON to `GeoJSONSource.setData` (see `courseOverlayFeatureCollection` in `src/lib/geo.ts`) — Svelte 5 Proxies often fail to render while `fitBounds` still works. RaceMap also re-clones before `setData`, seeds the source with that collection on first add, and calls `triggerRepaint()`.
- MapLibre v6 + Vite/SvelteKit: import via `#lib/maplibre.js` which calls `setWorkerUrl` with `maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url` before any `Map` is created. Without this, GeoJSON overlays silently fail to render in production builds while raster tiles still work. Kit 3 uses `#lib` via `package.json` `imports` (not `$lib`).
- RaceMap basemap switcher (Outdoors | optional Satellite): default Outdoors (MapTiler **Wanderstories** custom vector style URL when `PUBLIC_MAPTILER_API_KEY` is set, else OSM raster); Satellite uses MapTiler `satellite-v2` via the same key (declared in `src/env.ts`, imported from `$app/env/public`; Satellite option only shown when key is set). Do not reintroduce `PUBLIC_MAP_TILES` or Thunderforest. RaceMap sets `attributionControl.customAttribution` to Wanderstories (`WANDERSTORIES_ATTRIBUTION` in `#lib/basemaps.js`) alongside style MapTiler/OSM credits. After `map.setStyle(...)` (remote style URL or inline Spec), re-add course GeoJSON sources/layers on `style.load` (listener before `setStyle`, `diff: false`) then call `drawCourses` — see `#lib/basemaps.js` and `RaceMap.svelte`.
- Course overlay paint uses high-contrast orange (`#ea580c`) with a near-white casing (`#fff7ed`) so the line stays visible on green OSM / park tiles (dark green was easy to miss).
- Race detail / listing maps load course overlays from `/races/:slug/course.json` (`RaceMap` `courseUrl` / per-overlay `courseUrl`). Public page loads omit `gpx` and `courseGeojson` (#260; `raceListingColumns` / `withoutCourseBlobs` in `src/lib/server/race-select.ts`). Elevation backfill is worker/admin-only — race `load` must not call `ensureRaceElevation`. A Vercel Draft Mode `HEAD` to the HTML race URL (`x-vercel-draft-status`) is unrelated to map fetches — do not treat it as a missing GPX/GeoJSON bug.
- Navigation UX (#260): root `+layout.svelte` shows a thin progress bar while `$app/state` `navigating` is set; main nav / race links use `data-sveltekit-preload-code="viewport"` (body still uses `data-sveltekit-preload-data="hover"`).
- GPX download links use `data-sveltekit-preload-data="off"` (and `data-sveltekit-reload` where needed) so the client router does not treat `/races/:slug/gpx` as a page navigation.
- Homepage (`src/routes/+page`): map overlays and a separate list of closed race links toggle together via a “Show past races” checkbox (default on when no live/upcoming); the “Active and upcoming” list stays active-only.
- Elevation: admin GPX upload/replace runs `processUploadedGpx` (`src/lib/server/elevation.ts`). It keeps the GPX's own `<ele>` when usable, else samples Mapterhorn terrarium WebP tiles (z13→z11 fallback, bilinear, in-memory tile cache, decoded with `sharp`), smooths over a 100 m distance window (`src/lib/elevation.ts`) and stores `elevation_gain_m` plus a stored GPX with `<ele>`. `course_geojson` stays 2D. Races with 0 m gain are backfilled on worker start (`elevation-backfill.ts`) or on the next admin save. Race page credits Mapterhorn.
- Drawn courses (#209): admin create page offers Upload GPX or Draw on map (`CourseDrawer.svelte`). Each leg is routed via admin-only `POST /admin/route` → `routeLeg` (`src/lib/server/routing.ts`; provider from `ROUTING_PROVIDER` = `ors`|`graphhopper`|`osrm`, `ROUTING_API_KEY`, optional `ROUTING_BASE_URL`/`ROUTING_PROFILE`; pure helpers in `src/lib/routing.ts`), falling back to straight lines. The drawn LineString is converted with `geojsonToGpx` and fed to `processUploadedGpx`, so it is stored exactly like an upload. Edits are serialized by `CourseEditor` (`src/lib/course-editor.ts`); the parent form blocks publish while routing is pending.
- Results embargo: `races.results_reveal_at` (optional). While in the future, `resultsHidden`/`canSeeResults` (`src/lib/reveal.ts`) hide times/ranks everywhere (race page, `/races` leaders, `/me`, rank-gain emails); admins still see boards. Race-end emails wait until the reveal. Any new surface that shows times must check it.
- Team boards: `races.team_size` (null = off) enables auto-linked teams (`findTeams` in `src/lib/teams.ts`: start/finish within `team_max_start_gap_s`, within `team_max_separation_m` throughout, connected group of exactly `team_size` distinct runners; team time = mean). Needs `attempts.trace` (downsampled `[epoch ms, lat, lng]` over the course effort interval, retaining off-course excursions; `courseEffortPoints` in `matching.ts`), stored by sync only when the activity has real timestamps. Served by `teamLeaderboard` and hidden by the results embargo like other boards.
- Runner uploads (#205/#213/#248): `/me` `?/upload` → `ingestUploadedActivity` (`src/lib/server/upload.ts`; GPX/FIT parsing in `src/lib/activity-file.ts`, needs timestamps, downsampled to 2 s) → `matchActivityToRaces` in `sync.ts` (shared with Strava sync). FIT records use position semicircles, the 1989-12-31 epoch and compressed timestamp headers; the endpoint also detects `.FIT` by header when the filename has no extension. `activities.source` is `strava`/`upload`/`garmin`; `strava_activity_id` is nullable. All ingestion sources must use `withActivityIngestion` / `findSameRun` (`activity-ingestion.ts`): per-runner transaction lock, same-start (+/-60 s) deduplication, atomic activities/attempts/notification jobs. Pass the transaction through the matcher, board queries and enqueueing. Unmatched uploads are not kept. Suspicious uploads are flagged, not rejected: `reviewUpload` (`src/lib/upload-review.ts`) checks implausible average pace, repeated GPS jumps and a track fingerprint already uploaded by another runner; the reason lands on `attempts.flagged_reason`, and admins review/clear it or remove the upload on `/admin/races/:slug`. Database regressions use only `RUNAROUND_TEST_POSTGRES_URL` (dedicated `runaround_test` DB; CI supplies it); the `server` Vitest project sets `fileParallelism: false` because those files share and truncate that DB.
- Accounts: magic-link sign-ups skip email onboarding (verified). When `MAGIC_LINK_ENABLED` is on, `/login` presents email first and Strava as an optional connection; a magic-link user connects Strava via `authClient.linkSocial` on `/me`; the `account.create` hook then sets `stravaAthleteId`, claims imported attempts and enqueues backfill. Athlete ownership is assigned only by the authenticated `account.create` hook, never inferred from an email prefix. Better Auth removes old OAuth links on first proof of an unverified email; `/me` checks actual account rows and offers a secure Strava reconnect, which re-enqueues backfill. Logging in with Strava from `/login` instead creates a separate account; if another runner still holds that athlete id with no Strava account row (orphaned by email-proof cleanup), the hook releases it to the new login rather than violating the unique `strava_athlete_id`. Admin from `ADMIN_EMAILS` is granted automatically only to a magic-link (verified) sign-up, never at onboarding.
- Newsletter (#168): opt-in only. Login consent rides on the magic-link callback (`?newsletter=1`); also captured on Strava email onboarding or the `/me` toggle. `src/lib/newsletter.ts` owns issue keys (monthly `monthly-YYYY-MM`, new-race `race-<slug>-YYYY-MM-DD` in Brisbane time), the 08:00-Brisbane first-of-month schedule and the email body; `src/lib/server/newsletter.ts` owns consent, the digest (upcoming/live races + top-three winners from races closed in the last 31 days, skipping embargoed results), issue dedupe (`enqueueNewsletterOnce`, `newsletter_sends`) and per-runner `send_email` jobs (digest built once per issue). The worker sends the monthly issue and schedules the next one; publishing a race from admin queues a per-race new-race issue. Unsubscribe links are HMAC-signed (`src/lib/server/newsletter-link.ts`, `NEWSLETTER_SECRET` or `BETTER_AUTH_SECRET`) and `/newsletter/unsubscribe` clears the preference. Magic-link sends from the `/login` action are IP+email rate-limited (`magic-link-rate-limit.ts`).
- Garmin (#107, `GARMIN_ENABLED` + `GARMIN_CLIENT_ID/SECRET` + `GARMIN_WEBHOOK_SECRET`): runners connect from `/me` (`/api/garmin/connect` → OAuth 2.0 PKCE → `/api/garmin/callback`, stored in `account` with `providerId` `garmin`; Garmin is a data connection, not a login). Garmin pushes Activity Details to `/api/garmin/webhook?secret=…`, which only enqueues `garmin_activity`; the worker runs `ingestGarminActivity` → `matchActivityToRaces`. Uses the shared ingestion transaction; exact Garmin IDs resume matching on redelivery, while same-start (+/-60 s) duplicates from other sources are skipped. Disconnect refreshes the access token (`freshGarminAccessToken`, tokens last ~24 h) before `DELETE user/registration` so Garmin stops pushing; the local link is removed even if that fails (and the refreshed token is not saved, `persist: false`). Every Garmin request goes through `garminFetch` with a 10 s `AbortSignal.timeout`. Helpers in `src/lib/garmin.ts`.
- Admin editing (#208): `raceEditable` (`src/lib/race-edit.ts`) — races are editable until they finish (`status` closed or `endsAt` past, judged on the stored row). The edit page renders read-only and the `update` action returns 403 for finished races.
- Leaderboards: `attempts.effortUrl` flows through `rankedLeaderboard` (`src/lib/boards.ts`); `LeaderboardTable` links the time when `safeHttpUrl` accepts http(s).
- Releases (#151): `package.json` `version` is shown in the footer and on `/releases` (GitHub Releases via API; `src/lib/releases.ts`). Keep `version.name` in `vite.config.ts` in sync with `package.json`. Nightly release workflow bumps the patch when a shipping dep changes.

## Security

Never commit `.env`, `.env.*` (except `.env.template`), or `strava_config.json`. Do not hardcode Strava, MapTiler, Cloudflare, or other keys; use env (`PUBLIC_MAPTILER_API_KEY` for maps). If a secret appears in git, stop, rotate it, and do not repeat the value in chat or commits.

## Vercel env (Sensitive / Secret)

Kit/adapter options live in `vite.config.ts` (`sveltekit({ adapter, … })`). Public client env keeps the `PUBLIC_` prefix (Kit 3 default; `env.publicPrefix` was removed). Server-only secrets (`BETTER_AUTH_SECRET`, `STRAVA_CLIENT_SECRET`, `STRAVA_VERIFY_TOKEN`, etc.) must **not** use `PUBLIC_` or `NEXT_PUBLIC_` — do not keep Supabase/`NEXT_PUBLIC_*` public prefixes for app secrets. Add those as **Sensitive** in Vercel → Settings → Environment Variables. If the UI still flakes, **Encrypted** (non-Sensitive) still works for server-only vars.

Every `pgTable` in `src/lib/server/db/schema.ts` ends in `.enableRLS()`; keep that for new tables. Production Postgres can be Supabase (Vercel integration), whose Data API exposes `public` to the `anon` key; the app connects as table owner, so RLS without policies blocks the API but not the app. `drizzle/0002_enable_rls_public_tables.sql` also revokes `anon`/`authenticated` grants when those roles exist.

## Git

- `main` is production. `develop` is staging and the default branch. Feature PRs target `develop`; promote to production with a PR from `develop` into `main`.
- **Never open a PR with `main` as the head branch** (including “sync main into develop”). This repo’s GitHub setting **automatically deletes the head branch when a PR is merged**, so a `main`→`develop` sync PR deletes `main` on merge. If `develop` needs the release merge commit, recreate/`git merge` without using `main` as the PR head, or leave `develop` one merge-commit behind until the next promote.
- Do not commit unless the user asks. Do not force-push `main` or `develop`. Do not merge PRs unless asked. Conventional, why-focused commit messages.
- **GitHub via `gh` only (#263).** Agents must use the GitHub CLI (`gh`) for issues, PRs, checks, releases, labels, and reviews. Do not use the browser, GitHub’s web UI automation, or other GitHub API clients when `gh` can do the job.

## Labels

Always apply **at least one** fitting label to every issue and PR you create. Prefer existing labels; create a new label only if none fits.

| Label              | When to use                                                                 |
| ------------------ | --------------------------------------------------------------------------- |
| `bug`              | Something isn't working (broken behaviour, wrong data, failed checks).      |
| `enhancement`      | New feature or request.                                                     |
| `documentation`    | Docs-only changes (`AGENTS.md`, README, comments that are the main change). |
| `javascript`       | PRs that primarily update JavaScript/TypeScript application code.           |
| `dependencies`     | PRs that update a dependency file (`package.json`, lockfile).               |
| `question`         | Further information is requested; open-ended product discussion.            |
| `good first issue` | Scoped work suitable for newcomers.                                         |
| `help wanted`      | Extra attention or a second pair of hands is needed.                        |
| `duplicate`        | Same as an existing issue or PR — link the original.                        |
| `invalid`          | Not actionable or not applicable to this repo.                              |
| `wontfix`          | Will not be worked on — say why in a comment.                               |

For mixed PRs, pick the primary intent (e.g. a bugfix that also touches docs → `bug`). Label both the issue and its PR.

## Package manager

This repo uses **pnpm** (`packageManager` in `package.json`).

- Install: `pnpm install` (do not use npm/yarn for installs in this repo).
- Scripts: `pnpm run <script>` / `pnpm exec <bin>`.
- Lockfile: `pnpm-lock.yaml` only — do not commit `package-lock.json` or `yarn.lock`.
- Local disk: pnpm's content-addressable store shares package contents across checkouts on the same machine.
- Do not pin `cookie` below `^2` in `pnpm.overrides`: SvelteKit 3 imports `parseCookie` from cookie 2.x; overriding to 0.7.x 500s every request.

Course drawing edits are serialized by `CourseEditor` (`src/lib/course-editor.ts`); the parent form blocks publish while routing is pending.
