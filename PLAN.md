# CoffeeOS: Specification & Staged Execution Plan

## 0. Global Rules for All Agent Sessions (READ FIRST)

1. **Scope:** Execute only the requested work. Implementers verify the stage gate
   and update its status; reviewers and test runners follow their output/handoff
   rules in `AGENTS.md` without editing this plan. Completed stages below describe
   the consolidated feature; dated notes distinguish fixes and remaining gaps.
2. **Plan maintenance:** Put a bug's cause, corrected implementation requirements
   and regression acceptance criteria in the stage that introduced the feature.
   Add dated verification there. Record each future update with the next unused
   stage number as required by `AGENTS_implementer.md`; a repair entry can refer
   to its owning stage rather than repeat its specification. Never renumber or
   reuse stages.
   Stages absorbed by this compaction remain in the history map below.
3. **Toolchain:** Vanilla TypeScript + Vite, no application framework. Use the
   existing `.venv`, managed by `uv` + `nodeenv`; prefix every direct Node/npm/npx
   command with `uv run`. `process.execPath` must be inside this project's `.venv`.
   Implementers run `uv run npm run build` after changes; it checks app/config types.
4. **Runtime and hosting:** Pin local DuckDB-Wasm/assets together. Preserve Vite
   `base: './'`, dev/preview COOP `same-origin` and COEP `require-corp`.
   Check relative assets at `/CoffeeOS/`; dev headers do not prove host isolation.
   Stage 52 adds a verified production shell cache to the isolation worker. Keep
   the deployment origin stable; an origin change needs a tested recovery plan.
5. **Data preservation:** Preserve IDs, bean/session relationships, units, dates,
   timestamp precision, null/empty distinctions, comments, photos and numeric
   precision. Historical CSV/Parquet backups remain readable. Use additive optional
   fields or explicit versioned migrations with immutable recovery copies.
   Never reset storage, replace unreadable data with empty tables, switch datasets
   on failure or overwrite snapshots during startup/deployment. Empty initialization
   requires confirmed first use. Stage 6 is mandatory for affected future updates.
6. **Mobile/browser checks:** Inputs/selects use 16px CSS text and controls have
   44px minimum targets, with the existing Stage 14 proportional-scale exception
   documented there. Safari is primary; isolated Firefox supplies additional OPFS
   coverage. Do not launch Chrome without explicit user authorization. Desktop
   geometry/synthetic pointers do not establish physical iOS, keyboard, Home Screen
   or storage-lifecycle behavior. Record tested environments and gaps explicitly.
7. **Extraction:** `extraction_pct = (yield_g * tds_pct) / dose_g`, where both TDS
   and extraction use percentage points. Round display only, never stored values.

### Consolidated stage history

This map preserves completed session numbers and outcomes. Requirements and dated
evidence now live with the owning stages, including fixes discovered after initial
acceptance. Earlier “pending” notes are superseded only by explicit later results;
completion/user acceptance does not imply every device or live-service path passed.

| Historical stage (all completed unless noted) | Owning stage(s) | Retained outcome |
| --- | --- | --- |
| Cross-stage bug review, 2026-10-25 | 2, 4, 5, 6 | Ownership/backend guards, committed-write warnings, date/number validation; memory-only fallback subsequently removed. |
| 8: Complete Upgrade Resilience Guards & Regression Coverage | 6 | 2026-10-26: safe startup and previous-build Safari/IndexedDB + Firefox/OPFS gates passed. |
| 10: Home Screen Bottom Navigation Layout | 1 | 2026-10-26: standalone layout corrected; physical iOS confirmation pending. |
| 12: Safari Automation Retry for Compact Brew Cards | 11 | 2026-10-26: Safari dev/production passed; intermittent fixture failure retained. |
| 13: Contain Bean Date Fields on Narrow iPhone Layouts | 3 | 2026-10-26: native date sizing constrained; desktop Safari geometry passed. |
| 17: Compact Brew Editor Header and Larger Chart | 14, 15 | 2026-10-26: header/date access, larger chart, aligned actions; disclosure later replaced. |
| 18: Direct Header Date Picker and Aligned Tasting Notes | 14, 15 | 2026-10-26: native header picker and aligned Grind/notes passed Safari. |
| 19: Larger Brew Graph with Tighter Measurement Spacing | 14 | 2026-10-27: 20% chart increase verified; fixed heights later superseded. |
| 20: Proportional Session Editor Fit | 14 | 2026-10-27: shared 80–100% scale and scrolling fallback passed Safari. |
| 23: Raise Portable Backup Size Limit to 1 GB | 22 | 2026-10-27: configuration/build passed; no 1 GB memory test. Later caps removed. |
| 26: Temporary In-App Drive Diagnostics for Personal Device Testing | 24 | 2026-10-27: simulated tests/rollback-only round trip passed; panel retired in 28. |
| 27: Recoverable Database Worker Startup and Loading Diagnostics | 2, 6 | 2026-10-27: worker-hang recovery/upgrade tests passed; user confirmed deployed fix. |
| 28: Registered Google Drive Connection and Remove Temporary Test UI | 24 | 2026-10-27: public client integrated, temporary panel removed, upgrade checks passed. |
| 29: Stable Session Editor While the Keyboard Is Open | 14, 22, 25 | 2026-10-27: simulated keyboard geometry passed; archive/Drive collection caps removed. |
| 31: Crawler-Readable Homepage | 30 | 2026-10-27: script-independent homepage/policy and populated upgrades passed. |
| 33: Implement Stage 25 Drive History, Transfers and Recovery | 25 | 2026-10-27: full workflow implemented; later live failure fixed in 35. |
| 34: Opt-In Live Drive Failure Diagnostics | 24, 25 | 2026-10-27: sanitized diagnostics passed; root cause subsequently fixed in 35. |
| 35: Correct Native Fetch Receiver in Drive Requests | 24, 25 | 2026-10-27: native transport fix, three-browser adapter checks and real Google upload/download passed. |
| 36: Record Acceptance of Drive Backup Stages | 24, 25 | 2026-10-27: user accepted 24/25/33; no additional test coverage implied. |
| 37: Dismiss Swipe Actions Before Opening Cards | 7, 16, 32 | 2026-10-27: tap/reverse-swipe dismissal and Safari populated upgrade passed. |

## Stage 1: Toolchain, Vite Scaffold & PWA 3-Tab Shell

- [x] **Status:** Complete; desktop checks passed, physical Home Screen checks pending.

### Goal

Provide the project-local toolchain and a mobile dark shell with Brew Controller,
Bean Manager and IO, deployed with relative PWA assets and database isolation.

### Tasks

1. Bootstrap only when `.venv` is absent: `uv venv`, `uv pip install nodeenv`,
   `uv run nodeenv -p --node=lts`, then `uv run npm ci` for a locked checkout.
   Keep TypeScript/Vite in devDependencies and caches/generated files untracked.
2. Configure strict TypeScript, Vite relative base and both dev/preview isolation
   headers. Load the local `coi-serviceworker.js`; retain its license and Safari
   compatibility retry for bodyless conditional 304 responses without validators.
   Stage 52 extends production builds with a verified, complete offline shell;
   updates wait for existing windows to close and never clear saved records.
3. Supply relative manifest/start URL, icons, standalone iOS metadata and
   `viewport-fit=cover`. Default to Brew Controller; tabs switch cleanly.
4. Share navy surfaces, light text, peach accents, visible borders/focus and
   dark native controls across every view and feedback state. Align theme/PWA
   background with `#0e1222` and use dark-compatible iOS status-bar metadata.
5. In standalone mode use the existing `100vh` workaround for WebKit viewport
   under-sizing, navigation as the last non-shrinking flex row and scrollable
   content above it. Retain home-indicator padding without duplicate overlay space.

### Acceptance Criteria (Stage 1 Gate)

- Type checks/build pass; default view, all tabs, keyboard navigation and scrolling
  work at phone/desktop widths without overflow or content hidden beneath tabs.
- Dark palette, native color scheme, focus and readable loading/error states are
  consistent. Controls retain mobile sizing except the documented editor scale.
- Test standalone geometry at 390×844 and 844×500 with 0/34px bottom padding:
  navigation ends at the shell bottom and content ends above navigation.
- Dev/preview headers pass. On a plain static repository-subpath host, relative
  assets load, worker isolation activates and cached-worker reload does not stall.
- Record actual host and physical iOS/Home Screen results independently; CSS
  simulation cannot close the native toolbar/safe-area acceptance gap.

### Verification — 2026-10-25–26

- Builds/type checks and initial shell/navigation checks passed (historical Chrome
  run); later Safari 27/macOS dev/production `/CoffeeOS/` suites verified theme,
  navigation, narrow layout, forms and reloads. Plain static subpath tests verified
  service-worker isolation/local assets; Safari cached-worker 304 retry passed.
- Dark-theme follow-up recorded 2026-10-26, with checks performed 2026-10-25.
  Stage 10's 2026-10-26 desktop Safari simulation passed both standalone sizes and
  padding variants without overflow. Dev/preview isolation headers passed.
- Physical iPhone/iPad installation, toolbar-gap resolution, rotation, safe-area
  reporting and deployed-host behavior were not established by these local checks.

## Stage 2: Database Layer & Schema (`src/db.ts`)

- [x] **Status:** Complete; local persistence/startup recovery passed, user confirmed deployed startup fix.

### Goal

Expose typed, serialized DuckDB CRUD with durable storage, bounded runtime loading
and recoverable failures that preserve the original collection.

### Tasks

1. Use pinned `@duckdb/duckdb-wasm`, local Vite-managed worker/Wasm/signed Parquet
   extension assets; disable automatic external extension downloads. Check the
   installed API, request persistent storage and close connections/workers on exit.
2. Preserve `Bean`/`BrewSession` fields in `src/types.ts`: string IDs/relationships,
   nullable date-only roast/freeze fields, creation/brew timestamps, nullable
   dose/water/yield grams, temperature °C, grind µm, TDS/EY percentage points,
   duration text and comment. Stage 9 adds optional nullable JPEG photos.
3. Register the physical `opfs://coffeos.db` handle with DuckDB alias `coffeos.db`.
   Use durable IndexedDB Parquet snapshots for the compatible runtime/backend.
   Selection/open/restore must obey Stage 6: no competing engine, dataset switch
   or memory-only fallback when access fails. Schema setup is idempotent.
4. Serialize `initDB`, bean/session reads and writes; parameter-bind values,
   join bean names, order descending by creation/brew date and filter sessions
   by bean when requested. Validate dates in years 0001–9999 and finite numbers.
5. Coordinate SQL transactions with atomic snapshots/CHECKPOINT. Pre-commit
   failures roll back; after-commit flush failures report that the change exists,
   refresh views and offer backup guidance rather than invite duplicate retries.
   Cleanup must not mask a committed result or the original error.
6. Reject worker `error`/`messageerror` during instantiation; the pinned worker
   otherwise clears pending requests without rejecting them. Use a 120-second
   inactivity deadline reset by real loading progress, terminating failed workers
   before persistent-file registration/open. Do not time out an active restore.
7. Show loading phase and read-only/copyable environment/resource details after
   ten seconds or failure, with Reload and a recoverable error. Never include
   collection contents. Release database ownership on initialization failure.

### Acceptance Criteria (Stage 2 Gate)

- Build and CRUD checks pass: binding, joins/filter/order, concurrent init/writes,
  nulls/zeroes, UTC timestamps, invalid dates/nonfinite numbers and reload.
- Only one engine owns the origin. Competing tabs fail recoverably and can open
  the original collection after ownership releases; they never open a fallback DB.
- Inject failed snapshot writes, corrupt Parquet and post-commit flush errors;
  check exact durable data/drafts, rollback versus committed warnings and retry.
- Missing worker, decode error and silent instantiation exit loading recoverably;
  slow progress resets the deadline. Compare durable bytes/backend before and
  after failure; Reload recovers exact records without a reset or backend change.
- Apply Stage 6's populated previous-build checks on both backends. Verify local
  assets/isolation/subpath and distinguish physical/deployed results from localhost.

### Verification — 2026-10-25

- Type checks/build, Firefox EH/OPFS and forced MVP/IndexedDB CRUD/persistence,
  corrupt-snapshot/write rollback and lifecycle suites passed. Safari 27/macOS
  startup, writes, joins, nulls, reload and static-subpath isolation passed.
- Cross-stage review added lifetime Web Lock, sticky backend, finite/date validation
  and committed-write warnings; Safari/Firefox regressions passed. Earlier accepted
  independent second-tab writes, lock-triggered fallback and memory-only storage
  are superseded by these guards and Stage 6; they are not supported behavior.

### Verification — 2026-10-27 (absorbed Stage 27)

- Eight Vite reloads and twelve production-mirror starts passed before the fix;
  they did not reproduce the user's precise Home Screen trigger. A missing-worker
  fixture reproduced the pinned runtime's indefinite loading path. Worker error,
  messageerror and inactivity handling fixed that path without storage mutation.
- Full Safari 27.2 suite/build/diff passed. Populated upgrades from `f5babb8`
  passed Safari/IndexedDB and Firefox/OPFS: all three worker failures preserved
  durable hashes and exact data, then Reload recovered; old backups still imported.
  Only fixtures shorten the timeout. Firefox verified simulated slow-start details;
  that final clock-based assertion was not rerun on Safari. Twelve corrected
  production-mirror starts passed. A transient Parquet NetworkError did not recur.
- Public deployed runtime assets were reachable with correct types; Pages had
  no native isolation headers and a ten-minute HTTP cache. User confirmed the
  deployed fix worked, without device/version details. Precise original device
  trigger and a full physical iOS/Home Screen lifecycle matrix remain unverified.

### Follow-up Verification — 2026-10-28

- R1 ordinary writes and imports now coordinate SQL/IndexedDB publication; see
  the Stage 44 failure matrix and populated upgrade evidence.

### Follow-up Verification — 2026-10-29

- Stage 52 adds a blob bootstrap for worker-controlled pages, importing the same
  Vite-managed DuckDB script under the page's isolation policy. Headerless
  production startup/offline reopen passed on Safari/IndexedDB and Firefox/OPFS.
  Worker object URLs are revoked after initialization or construction failure;
  existing ownership, saved-data guards and runtime quarantine remain intact.

## Stage 3: Bean Manager Tab (`src/views/beanManager.ts`)

- [x] **Status:** Complete; desktop Safari passed, physical iOS date-control checks pending.

### Goal

Create beans and display each bean's complete, correctly associated brew history.

### Tasks

1. Provide required nonblank Name and optional native Roast/Freeze date inputs.
   Save through `addBean`, reset after success, refresh the list and prevent double
   submits. Rollback retains the draft/list; committed warnings follow Stage 2.
2. Render names/dates and all sessions descending by brew date: full timestamp,
   every input/result metric and comment. Use safe text rendering, preserving
   multiline text, zero/null distinctions and empty-history feedback.
3. Constrain native date appearance, border-box width, internal value minimum
   height and alignment so padded iOS date inputs cannot exceed their grid cell.
   Keep native date semantics; later compact/edit workflows are in Stages 21/32.

### Acceptance Criteria (Stage 3 Gate)

- Name-only/dated beans save once, reset and persist after reload; blank/whitespace
  names fail. Inject a storage failure, retain the entered values and retry once.
- Histories contain only the selected bean's sessions in correct order, render
  markup-like text safely, refresh on tab entry and retain all fields after reload.
- Measure actual field bounds with empty/populated dates at 320, 375, 390, 393,
  420, 430 and 852px: dates match Name in a single column and fit both desktop
  grid cells. No horizontal overflow; native type/date values, 16px text/44px height
  remain. macOS success does not rule out the iOS-specific sizing defect.
- Build/Safari regressions and production-subpath/isolation checks pass; record
  physical iPhone/iPad date picker, keyboard and Home Screen checks separately.

### Verification — 2026-10-25–26 (includes Stage 13)

- Safari 27/macOS passed creation/validation/reset/double-submit, safe complete
  histories, storage-failure retry, reload and production static-subpath workflows.
- Date sizing issue was not reproduced on macOS; WebKit issue 301648 identified
  the iOS padded-width risk. Scoped constraints added; dev/production exact-width
  checks passed all seven widths, empty/populated, including two-column layouts.
  At 393px, fields measured 327px within a 361px card; native semantics retained.
- Build, full Safari regression suite and dev/preview headers passed. Physical
  iOS/date-picker and deployed-host checks remain unverified by these runs.

### Follow-up Verification — 2026-10-28

- R7 collapsed bean rows fetch counts; opened histories use 50-session pages.
  Hidden views refresh on entry. See Stage 44 measurements and Safari
  interaction checks.

## Stage 4: Brew Controller & Live Extraction Chart

- [x] **Status:** Complete; desktop Safari workflows passed, physical iOS pending.

### Goal

Show the chronological brew feed and create sessions with live extraction and a
responsive brewing-control chart. Stages 14–16 own the later editor/edit/delete UI.

### Tasks

1. Default to a feed ordered by `brewed_at DESC`, showing bean name, timestamp,
   input/result values and comment. New Session opens a cancellable labeled form.
2. Require an existing bean; if none exist, link to the bean form. Preserve drafts
   while refreshing bean choices across tabs. Accept optional dose, water, time,
   temperature, grind, comment, yield and TDS with appropriate decimal input modes.
3. Recompute EY on dose/yield/TDS input: valid positive operands display two
   decimals; missing/zero/negative operands display `—`. Store full precision.
4. Draw extraction X=14–26%, TDS Y=0.95–1.75%, grid, shaded nine-region quality
   labels, live result marker and dashed guides. Provide readable accessible
   region/result text, invalid/empty state and explicit off-scale feedback.
5. Save once through the serialized DB path, refresh both feed and bean histories,
   reset/cancel cleanly and restore focus. On rollback keep the draft/chart;
   on a committed warning exit the draft and show the saved result/backup guidance.

### Acceptance Criteria (Stage 4 Gate)

- Required bean, no-beans navigation, optional/zero/null fields, ordering, safe
  text rendering, cancel/focus and cross-tab draft retention pass in Safari.
- Test formula/display versus exact saved numbers, every chart region, endpoints,
  off-scale values, invalid inputs, live guides and cancel/reset clearing.
- Save updates both views immediately and persists. Repeated submits insert once;
  inject rollback and committed-flush failures and verify distinct retry behavior.
- Build, phone layout/control sizes, production `/CoffeeOS/` workflows and
  isolation headers pass; physical keyboard/touch/Home Screen gaps are explicit.

### Verification — 2026-10-25

- Build and Safari 27/macOS dev/plain-static production suites passed all creation,
  formula, chart-region/range/accessibility, duplicate-submit, rollback/retry,
  safe-text, draft/cancel and immediate-history/reload checks. Safari select
  appearance was adjusted to honor 44px height. No overflow at 390px.
- Service-worker isolation, local assets and dev/preview headers passed. Physical
  iPhone/iPad, native keyboard, Home Screen and actual host checks remain open.

### Follow-up Verification — 2026-10-28

- R5 session drafts check the original record atomically; R7 hidden Bean Manager
  work is deferred after saves. See Stage 44 precision/conflict and interaction
  checks.

## Stage 5: Historical CSV/Parquet IO & Deployment

- [x] **Status:** Complete; legacy compatibility retained, normal UI superseded by Stage 22.

### Goal

Preserve interoperable legacy backups and a reproducible GitHub Pages deployment.

### Tasks

1. Maintain combined/separate CSV and Parquet readers/export fidelity in the data
   layer. Keep beans without sessions and empty tables. Normal file UI now uses
   Stage 22's `.coffeeos` archive; expose historical imports through its legacy path.
2. Stage imports with fixed SQL identifiers; validate complete input before atomic
   upsert by ID. Do not rely on automatic CSV inference or blind replacement to
   preserve relationships, null markers, dates, precision and optional fields.
3. Retain selections on rollback and make cleanup unable to mask success/errors.
   Report applied counts, refresh both histories and distinguish committed warnings.
4. Prepare downloads and use a separate user-activated Share action, with download
   fallback. Deploy `dist/` via Pages Actions on main/manual runs with Node LTS,
   locked dependencies and separate build/deploy jobs; preserve origin/storage.

### Acceptance Criteria (Stage 5 Gate)

- All four combined/separate CSV/Parquet variants round-trip exact logical data,
  including empty collections, beans without sessions, reordered columns, IDs,
  joins, timestamps, precision, null/empty/literal-null-marker values and Unicode.
- Repeated imports are idempotent; referenced-bean updates/session moves work.
  Invalid schemas/duplicate IDs/orphans/nonfinite numbers/invalid dates or corrupt
  Parquet fail atomically. Date range is 0001–9999. Failure retains files for retry.
- Test second-table/snapshot rollback and committed-warning cleanup semantics;
  Share success/cancel/error fallback must not lose prepared downloads.
- Build/workflow validation and Safari subpath/isolation checks pass. Hosting,
  physical Files/Share and Stage 6 deployment upgrades require separate evidence.

### Verification — 2026-10-25

- Type checks/build, workflow YAML and Safari 27/macOS full IO suite passed:
  four variants including empty fixtures, exact values, idempotence, invalid-batch
  rejection, storage rollback, retry and mocked Share. Date/number validation and
  cleanup/committed-warning fixes passed the cross-stage Safari/Firefox review.
- Production plain-static subpath/service-worker isolation and reload passed;
  dev/preview headers checked. Historical memory-only test fixtures predate Stage
  6's durable-only startup policy and do not authorize application memory fallback.
- No GitHub Actions deployment, physical Files/Share or host acceptance was
  established by this stage. Stage 22 replaces ordinary CSV/Parquet export controls.

### Follow-up Verification — 2026-10-28

- R1 legacy CSV/Parquet imports share coordinated commit handling. R6 damaged
  historical photos have an explicit preservation option. See Stage 44 old-file
  and failed-commit checks.

## Stage 6: Upgrade Compatibility & Persistent Data Protection

- [x] **Status:** Complete for implemented local gates; platform/deployment limits remain.

### Goal

Make upgrades, startup and failures preserve the same exact recoverable collection.

### Tasks

1. Keep `coffeos.db` / `coffeos.db.wal`, IndexedDB `coffeos-snapshots`, store
   `snapshots`, keys `tables-v1` / `backend-v1` and lock `coffeos-database` stable.
   Never derive identities from build/version/URLs. Preserve all data contracts
   in the global rules; schema/format changes need explicit versioned migrations.
2. Acquire a lifetime ownership lock and read required backend metadata before
   opening data. Preserve the selected durable backend. Reject denied metadata,
   unknown markers/schemas, invalid snapshot envelopes, corrupt Parquet, missing
   remembered files/snapshots and ambiguous/inaccessible legacy OPFS.
3. Inspect existing files before creation. Confirm first use before initializing;
   new IndexedDB storage saves the empty snapshot before its backend marker.
   A marker with a missing snapshot is a recovery error, even if it might be an
   older unused install. Never silently switch backends, auto-merge historical
   split datasets or offer an empty memory-only replacement.
4. Preserve originals and immutable pre-migration copies; make migration/retry
   atomic/idempotent. Unsupported/newer formats fail without mutation. Include
   interruption, rollback and original-build reopening in migration coverage.
5. Follow `tests/UPGRADES.md`: seed an immutable previous build, export old backups,
   replace with candidate at the same isolated profile/origin and `/CoffeeOS/`,
   update worker bytes, reload repeatedly, compare every field and add new records.
   Exercise IndexedDB and OPFS separately; run shared-port suites sequentially.
6. If lockfile packages differ, install/build old and candidate fixtures separately;
   never bypass dependency guards. Keep test hooks in `.cache`, outside `dist`.
   Extend failure injections for each new dependency/schema/startup/worker change.

### Acceptance Criteria (Stage 6 Gate)

- `test:upgrade` (Safari/IndexedDB) and `test:upgrade:firefox` (isolated Firefox/OPFS)
  retain every exact field/relationship after previous-build replacement/startup/
  reload. Historical CSV/Parquet imports stay idempotent; new writes survive too.
- Inject metadata denial/unknown backend/schema, missing remembered data, corrupt
  snapshots/Parquet, interrupted restore, lost isolation/OPFS permission and lock
  contention. Compare durable byte hashes; fail recoverably with no active empty
  database and recover original records after access returns.
- Apply Stage 2 worker error/decode/timeout failures before persistent open; release
  ownership and verify Reload, with no dataset switch or empty snapshot overwrite.
- For each migration test recovery-copy failure, interruption after schema DDL,
  rollback, old-build reopening and successful retry without replacing recovery.
- Build and relative assets/isolation pass. Record prior commit, browser/backend,
  fixture contents, failure results and unverified paths in each affected update.
  Same-build reload/fresh DB tests alone never establish upgrade safety.
- No deployment/worker/cache path clears storage; any planned identity/origin move
  has a verified migration/transfer and access to the original until recovery passes.

### Verification — 2026-10-26 (includes Stage 8)

- Initial Stage 6 was requirements-only; Stage 8 completed the guards and harness.
  Added `test:upgrade` / `test:upgrade:firefox`, immutable default fixture `2ccf66c`
  and instructions in `tests/UPGRADES.md`. No storage/format identity changed.
- Both populated suites passed same-profile/origin build replacement, changed
  worker, exact comparisons, old backups, new writes/reloads and the failure
  matrix above. Metadata/backend/schema failures preserved durable byte hashes;
  IndexedDB additionally covered corrupt/missing/invalid/interrupted snapshots;
  OPFS covered isolation/directory/file access. Locks rejected competing startup.
- Full Safari and Firefox DB regressions, build/script syntax/diff and local
  headers passed. Automatic memory-only fallback removed. No migration introduced
  here; Stage 9 supplies actual schema-migration rollback evidence.

### Verification — 2026-10-27 (later upgrade evidence)

- Stage 27 upgrades from `f5babb8` passed worker-failure preservation on both
  backends (see Stage 2). Subsequent feature notes record recent-build fixtures,
  including `abcddcd`, `a0a427d`, `27e039b`, `4d31002` and `0fb9a4d`.
- Safari OPFS, DuckDB-version upgrade fixtures, physical iOS/Home Screen
  lifecycle and actual hosted build replacement/headers remain unverified.
  Local worker replacement uses host isolation headers; it is not live Pages
  upgrade proof. Future migrations/dependency/origin changes need their own tests.

### Follow-up Verification — 2026-10-28

- Stage 44 repeats populated previous-build IndexedDB/OPFS upgrades, old-file
  imports and failed-startup preservation; collection storage identities remain
  unchanged.

## Stage 7: Collapsible Bean Entries & Swipe-to-Delete

- [x] **Status:** Complete; local gestures/deletion/upgrades passed, physical touch pending.

### Goal

Keep bean histories compact and provide deliberate, recoverable bean deletion.

### Tasks

1. Use accessible details/summary: name, defined dates and session count initially;
   summary tap/keyboard toggles history. Stage 21 adds pinned inspection.
2. Left swipe reveals Delete; reserve vertical/short/cancelled gestures for normal
   interaction, suppress the swipe-generated click, provide actions menu/Escape.
3. While actions are visible, consume a deliberate surface tap only to close them;
   do not expand/collapse history. Reverse swipe closes the current action first.
   Stage 32 adds Edit on the opposite side; crossing requires a subsequent swipe.
4. Delete the bean and linked sessions atomically, preserving unrelated records.
   The pinned DuckDB's eager FK index requires the existing retained-session-table
   swap with identical constraints inside the transaction, not naive child/parent
   DELETE. Guard duplicate submits and preserve rollback/committed warnings.

### Acceptance Criteria (Stage 7 Gate)

- Initially hidden history/empty message, independent summary toggles, expanded
  state and keyboard actions pass. Swipes never activate a card or delete data.
- Test fresh pointer-down/up taps separately from swipe-generated clicks: a tap
  closes Delete/Edit without toggling even inside expanded history; next tap works.
- Test Edit→closed→Delete and Delete→closed→Edit. One reverse swipe reveals neither
  action; the next may reveal the other. Menu dismissal and buttons still work.
- Explicit deletion affects exactly one bean/all its sessions, refreshes both
  views and survives reload. Inject table-swap and snapshot failures; exact original
  records survive rollback/reopen, retry deletes once, unrelated data stays exact.
- Build/Safari/subpath/isolation and Stage 6 upgrades pass; non-writing gestures
  preserve exact records/reload. Report synthetic versus physical coverage.

### Verification — 2026-10-26–27 (includes Stage 37)

- Initial build/full Safari and populated `2ccf66c` Safari/IndexedDB + Firefox/OPFS
  suites passed collapse, synthetic gestures, scoped deletion, table-swap/snapshot
  rollback, retry and reload, with unchanged identities/formats.
- 2026-10-27 Safari 27.2 full suite and populated `TEST_PREVIOUS_REF=HEAD`
  upgrade passed fresh-tap dismissal, both close-before-opposite transitions,
  expanded-history/menu dismissal, next-tap activation and exact non-writing data.
  Build/diff, local headers and all eight production resources passed.
- Stage 37 did not rerun Firefox/OPFS. Physical touch/scroll arbitration, screen
  reader operation, Home Screen lifecycle, Safari OPFS and deployed host remain open.

### Follow-up Verification — 2026-10-28

- R1 cascading deletes share coordinated commit handling; R3 committed deletion
  alerts are outside the editor/rows; R7 histories load on demand. See Stage 44
  regressions.

## Stage 9: Optional Compressed Bean Photos

- [x] **Status:** Complete; local photo/migration gates passed, physical device pending.

### Goal

Add optional bean photos with a recoverable additive migration and old-backup fidelity.

### Tasks

1. Offer native image picker, preview/remove; resize longest edge to 1600px,
   JPEG quality 80% (65%/50% fallback), data URL ≤2 MB. Reject unreadable images,
   block submission during preparation and keep failed drafts for retry.
2. Add nullable `photo_jpeg` through schema v2. Save immutable original Parquet at
   `schema-v1-before-photos` before OPFS ALTER or first later IndexedDB writes.
   Transfer copies into the worker so recovery buffers cannot become detached.
3. Keep storage identities and legacy headers readable. Missing historical photo
   columns retain existing photos; explicit nulls in new backups mean removal.

### Acceptance Criteria (Stage 9 Gate)

- Save with/without photo, preview/remove/reset/error and expanded rendering pass;
  a 2400×1800 PNG becomes a 1600×1200 JPEG. Invalid decode never changes records.
- All four historical CSV/Parquet variants and `.coffeeos` preserve photos/exact
  records; legacy merges without the column retain saved photos.
- Populated v1→v2 OPFS/IndexedDB upgrades retain exact data. Inject recovery-copy
  failure and failure after ALTER before commit; old build reopens original data,
  retry/reload succeeds, immutable recovery stays intact with non-detached bytes.
- Build/Safari/subpath/isolation checks pass; record device image-format/lifecycle gaps.

### Verification — 2026-10-26

- Safari caught detached snapshot buffers before recovery-save; restore now
  transfers a copy. Full Safari/build/diff and Safari/IndexedDB + Firefox/OPFS
  populated upgrade suites passed, including post-ALTER rollback/old-build reopen.
- Resize/save/reset/display, four backup variants/reload and invalid decode passed;
  Firefox also checked removal and legacy photo retention. Local headers/subpath
  assets passed; runtime/dependencies/storage names remained stable.
- Physical camera/library, HEIC/orientation, Home Screen lifecycle, Safari OPFS
  and deployed-host checks remain unverified; unsupported images fail recoverably.

### Follow-up Verification — 2026-10-28

- R6 new photos use consistent encoding/marker checks. Previously accepted
  damaged photo bytes survive upgrade and explicit legacy import; compatibility
  archives use format 2. See Stage 44.

## Stage 11: Compact Mobile Brew Cards & Saved Charts

- [x] **Status:** Complete; Safari retry passed. Feed disclosure later superseded by Stage 15 direct editing.

### Goal

Provide a compact date/bean/EY feed and saved-brew chart access on phone widths.

### Tasks

1. Keep collapsed summaries readable, wrap long bean names, show missing EY as a
   dash and full details/chart on access. Original lazy disclosure charts are
   historical; direct editor opening in Stage 15 is the current feed interaction.
2. Preserve null/missing/out-of-range chart feedback, safe areas and compact spacing.
3. Verify installed Safari dev/production; investigate automation failures and
   report partial runs without equating a Firefox pass to Safari acceptance.

### Acceptance Criteria (Stage 11 Gate)

- Compact summaries, dates/bean names/EY and long-name wrapping fit 393px; saved
  charts retain exact coordinates, invalid/empty text and range feedback.
- Original disclosure toggle/lazy chart checks are historical evidence; current
  card activation must satisfy Stage 15, never reintroduce disclosure accidentally.
- Full Safari dev/production, build and local headers pass; distinguish transient
  fixture failures from diagnosed application bugs and retain unresolved limits.

### Verification — 2026-10-26 (includes Stage 12)

- Initial Safari session creation timed out; Firefox production UI passed, while
  dev stopped at an unsupported multi-window command. No Safari pass then claimed.
- Retry connected Safari 27/macOS: full dev and production `/CoffeeOS/` suites
  passed UI, cards/charts, writes/reloads and historical IO. Initial dev empty-engine
  fixture failed with an OPFS/isolation recovery error; diagnostic and unchanged
  reruns passed. Cause unconfirmed; no application fix claimed.
- Build/diff and headers passed. Physical iOS/Home Screen, hosted behavior and
  previous-build upgrade paths were not established by this presentation rerun.

### Follow-up Verification — 2026-10-28

- Stage 44 preserves brew card editing/swipes and defers hidden Bean Manager
  work. Session drafts reject imported record changes atomically.

## Stage 14: Single-Page iPhone Brew Editor

- [x] **Status:** Complete; later Safari layout/keyboard simulations passed, physical iOS pending.

### Goal

Fit the graph and labeled measurements into a stable mobile editor with reachable
actions, including small screens, safe areas and software-keyboard viewport changes.

### Tasks

1. Hide shell branding/intro/tabs only while editing; restore on exit. Place chart
   above bean selection and two input/output columns; labels focus native inputs.
2. Put the native datetime control over the visible edit-header timestamp, with
   accessible name/focus indication. No extra Brewed row or layout shift. Align
   Grind and Tasting notes in matching rows; keep accessible chart descriptions
   while visually hiding the redundant caption. Stage 15 owns edit semantics.
3. Use shared proportional scale from width/height and safe areas, reference
   393×759 usable viewport and minimum 80%. Give spare height to the chart;
   scrolling body and persistent action row prevent gaps or covered final fields.
   This supersedes historical fixed 160/220/240/264/288px chart heights.
4. Preserve 16px computed input font and 44px unscaled controls. Existing shared
   scaling can reduce visual targets to 35.2px; retain this explicit limitation
   rather than claim universal 44px visual sizing or physical no-zoom verification.
5. Before native input UI opens, capture height/scale/chart/safe-area geometry.
   Hold it through keyboard shrink and focus transfer; add covered-area scroll
   space instead of compressing the editor. Release stale sizing on exit, recovered
   blur/viewport, width/orientation change and cancel/reopen, without losing drafts.
6. Keep recoverable save errors visible and scroll-reachable; retain chart/draft
   on rollback. Do not add persistence or format changes for layout refinements.

### Acceptance Criteria (Stage 14 Gate)

- Actual DOM/CSS frames at 320×568, 320×852, 375×667, 375×812, 393×680,
  393×852, 430×932 and 852×393 fit horizontally with/without simulated 59/34px
  safe areas. Normal 393×852 and 375×667 editors fit without scroll, keyboard closed.
- Chart fills spare height; only intentional padding remains above actions. At
  minimum scale/short heights, scroll reaches Comment above the pinned actions.
  Header/labels/fields/actions scale together; Grind/notes align within 1px.
- Timestamp hit testing targets the native control; no extra date row appears.
  Labels focus inputs and date changes update the header without shifting content.
- Focus then reduce frame/visual viewport by 300px: exact editor/graph/control
  dimensions and draft values stay stable. Covered fields scroll into view;
  field transfer, blur/dismissal, height/width resize and cancel/reopen clear stale
  captures appropriately. Also test native keyboard on physical iOS when available.
- Save/cancel/shell restoration, error/retry, reloads and existing IO regressions
  pass; build/local headers/production subpath remain valid. Record browser fallback
  and scaling/accessibility limitations rather than treating simulations as devices.

### Verification — 2026-10-26 (original editor; Stages 17–18)

- Initial Safari automation timed out. Firefox initial production suite and final
  targeted editor/failure/retry capture passed; final full repeat exited during
  IO reload, and dev stopped in a capability-loss fixture. No crash/storage fix
  or complete final Firefox rerun claimed. Exact-width frames fit; synthetic
  1179×2556 preview saved at `.cache/brew-editor-iphone-15-pro.png`, not a device image.
- Later Safari 27.2 dev/production suites passed header/date targeting, native
  picker overlay, Grind/notes alignment, fixed actions and safe-area geometry.
  Stage 17's timestamp disclosure was superseded by Stage 18's direct overlay.

### Verification — 2026-10-27 (Stages 19–20 and 29)

- Safari dev/production suites passed final proportional layout at all eight
  frame sizes. At 393×852 chart grew to 314px; measurement/action gap was the
  intended 12px. Short/landscape layouts stopped at 80% and scrolled to final fields.
- Keyboard simulation at 393×852 and 375×667 retained exact geometry/drafts under
  300px shrink; covered-field scrolling, focus/dismissal, recovery, width change
  and reset/reopen passed. Production `/CoffeeOS/`, build/diff/headers passed.
- These UI-only refinements did not rerun populated upgrades. Physical keyboard
  animation, zoom/touch precision with scaled targets, enlarged text, browser
  chrome, native picker, Home Screen and deployed-host behavior remain unverified.
  Older browsers' unscaled scrolling CSS fallback was not tested.

## Stage 15: Direct Brew Session Editing & Persistent Save/Cancel

- [x] **Status:** Complete; Safari UI and both-backend populated upgrades passed, physical iOS pending.

### Goal

Edit the original brew record directly without losing imported values or precision.

### Tasks

1. Feed card activation opens the complete prefilled editor; retain the original
   ID, bean relationship, date and all nullable fields. Cancel never writes.
2. Update through the serialized transaction path. A no-op edit preserves exact
   dates/numbers/nulls/empty or whitespace/multiline comments and imported EY.
   Recalculate EY only when dose/yield/TDS changes. Compare normalized native
   datetime input against its initial value so unchanged saves preserve the
   original sub-millisecond timestamp rather than reserialize it via JS Date.
3. Keep Save/Cancel in a persistent action row with safe-area/scroll clearance;
   follow Stage 14's current layout and keyboard rules. Prevent double submits;
   rollback retains drafts, committed warnings exit the draft and refresh data.

### Acceptance Criteria (Stage 15 Gate)

- Edit each field/bean/date in place, with original ID and no duplicate record.
  Cancel/reopen restores saved data. Save unchanged then compare full CSV values
  byte-for-byte, especially microsecond timestamps after native-input normalization.
- Imported EY survives unrelated edits; operands changed by the user recalculate
  it. Preserve null versus empty, whitespace comments and binary64 values.
- Inject update/snapshot/commit errors: exact rollback and reopen, retained draft,
  retry once and committed-warning behavior. Pinned actions remain reachable.
- Build/Safari and Stage 6 upgrades on both backends, old backup imports and
  production-subpath/isolation pass; physical native picker/keyboard gaps recorded.

### Verification — 2026-10-26

- Safari 27.2 production UI/layout suite and populated upgrades from `2ccf66c`
  passed on Safari/IndexedDB and Firefox/OPFS. Tests covered every field, no-op
  precision/null/text/imported EY, cancel, rollback/reopen/retry/double-submit/reload.
- Final upgrades explicitly preserved unchanged sub-millisecond dates byte-for-byte
  in CSV after native input normalization. Original Stage 1 misplaced edit result
  belongs here. Build/diff/headers and `/CoffeeOS/` assets passed.
- Physical iOS picker, keyboard, larger text, Home Screen and actual host remain
  unverified; current proportional layout supersedes original fixed-size assertions.

### Follow-up Verification — 2026-10-28

- R1 session writes share coordinated commit handling; R5 stale session drafts
  reject imported changes, including microseconds. See Stage 44 exact-data and
  failure tests.

## Stage 16: Swipe to Delete Brew Sessions

- [x] **Status:** Complete; Safari/IndexedDB + Firefox/OPFS checks passed, physical iOS pending.

### Goal

Delete exactly one brew through deliberate swipe/actions without accidental editing.

### Tasks

1. Left swipe reveals a separate Delete button; right swipe/Escape/menu dismiss.
   Keep keyboard-accessible actions, mobile targets, vertical scrolling and swipe
   click suppression; short/cancelled gestures never reveal deletion.
2. A fresh surface tap while Delete is visible closes it without opening the
   editor; next tap opens normally. Reverse swipe closes the revealed action.
3. Delete transactionally, refresh counts/histories and prevent repeated submits.
   Retain drafts/data on rollback and show backup guidance after committed flush errors.

### Acceptance Criteria (Stage 16 Gate)

- Test intentional swipe versus fresh tap, opposite-swipe/Escape/menu dismissal,
  ordinary editing and vertical/short/cancelled gestures. Dismissal cannot open
  the editor; swipe completion cannot activate the card. Actions remain usable.
- Explicit Delete removes exactly the selected session, preserving every bean/
  sibling field, counts/history and reload. Failure rollback/retry deletes once.
- On injected post-commit CHECKPOINT failure, export the committed collection;
  do not promise reload durability until a later healthy flush succeeds.
- Build/Safari, phone geometry, Stage 6 upgrades/old backups and subpath/headers
  pass; non-writing gestures preserve exact records, device limits stay explicit.

### Verification — 2026-10-26–27 (includes Stage 37)

- Initial Safari 27.2 full production/targeted gestures and both populated `2ccf66c`
  upgrade suites passed deletion scope, exact siblings, rollback/retry/duplicate,
  reload and committed-warning backup. Incorrect failed-CHECKPOINT durability
  expectation was corrected; no durability guarantee after failed flush claimed.
- Stage 37 Safari/full IndexedDB upgrade passed fresh-tap Delete dismissal,
  opposite swipe/menu, normal editor opening, cancelled/vertical gestures and
  exact non-writing data. Build/diff/headers/eight relative resources passed.
- Firefox/OPFS not rerun for Stage 37. Physical touch/scroll, native keyboard,
  Home Screen lifecycle, Safari OPFS and deployed host remain unverified.

### Follow-up Verification — 2026-10-28

- R1 session deletion shares coordinated commit handling. Stage 44 verifies
  rollback/reopen, retry and committed warnings; hidden histories refresh on tab
  entry.

## Stage 21: Compact Bean Editor & Pinned Bean Histories

- [x] **Status:** Complete; desktop Safari/IndexedDB upgrades passed, physical iOS pending.

### Goal

Keep bean creation compact and inspect long histories without losing collection position.

### Tasks

1. Start with accessible Add a bean toggle; closing preserves drafts, no-beans
   navigation opens/focuses the form. Fit name/dates/photo/submit above navigation.
2. Pin inspected heading at content top, scroll only history and retain the final
   session above navigation. Include native `::details-content` in flex sizing.
3. Close via heading/history/photo/blank space or Escape, restoring collection
   scroll/focus. Preserve text selection, vertical scrolling and actions/swipes.
   If swipe actions are open, Stage 7's dismiss-first rule takes priority.

### Acceptance Criteria (Stage 21 Gate)

- Hidden initial form/toggle state/draft preservation/no-beans focus pass. At
  393×759 and 393×852, with/without 59/34px safe areas, photo-inclusive form fits;
  320×568, 375×667 and 430×932 stay horizontally contained, controls 16px/44px.
- Long history scrolls both ways at 320/375/393/430px without moving heading;
  last session is reachable. Close restores prior collection position/focus.
  Menu actions leave inspection open; visible swipe actions dismiss first.
- Build, Safari dev/production, persistence/IO and Stage 6 affected-path checks pass.
  Record physical touch/selection and backend/host paths not rerun.

### Verification — 2026-10-27

- Safari 27.2 dev/production/full suite and exact frames passed form/history fit,
  scroll/position/focus and action isolation after fixing details-content flex sizing.
  Build/diff/headers/subpath passed. Populated `2ccf66c` Safari/IndexedDB upgrade
  passed exact records, old backups, failure recovery and edit/photo/delete regressions.
- OPFS upgrades not rerun in this feature session; older Safari, physical native
  selection/touch/keyboard, Home Screen and deployed host remain unverified.

### Follow-up Verification — 2026-10-28

- R7 expanded histories page through all stored sessions; collapsed beans render
  no metrics rows. Stage 44 repeats pinned scrolling, keyboard, selection and
  swipe checks.

## Stage 22: Portable Single-File CoffeeOS Backups

- [x] **Status:** Complete; Safari/Firefox/interoperability/upgrades passed, signed-zero and device limits retained.

### Goal

Use one standard, portable `.coffeeos` file for exact collection backup and explicit
merge, retaining old backups and recoverable overwrites.

### Tasks

1. Keep `docs/backup-format.md` normative and fixture
   `docs/fixtures/example-v1.coffeeos` independently readable. Ordinary unencrypted
   ZIP contains exactly root `manifest.json`, `beans.parquet`, `brew_sessions.parquet`;
   export STORE, accept STORE/DEFLATE, MIME `application/zip`. Recognize contents
   despite generic MIME or `.zip` extension; empty full-schema tables are valid.
2. Manifest: `format=coffeeos-backup`, archive/data-schema versions both 1,
   UUID backup ID, UTC exported time, informational producer/version and exactly
   two fixed table descriptors: path, row count, byte length, SHA-256, ordered
   typed/nullable/unit columns, primary keys and session→bean FK. Validate known
   contracts/actual Parquet; informational properties cannot authorize new SQL.
3. Preserve exact logical records, photos in `beans.photo_jpeg`, null/empty/text
   distinctions, units and duration notation. Export stored EY, not recalculated
   UI values; never round-trip table data through JS Date/JSON. Exclude derived
   bean names, storage metadata, locks and credentials. Validate archive-internal
   relationships even when missing parents happen to exist locally.
4. Capture both Parquet tables/counts/time in one serialized DB operation, then
   release the queue for hash/ZIP work. Use pinned `fflate` 0.8.3/license/lockfile.
   Release temporary buffers/files/object URLs and preserve earlier prepared
   downloads on failure. Export must not exceed its own reader's supported format.
5. Audit ZIP directory/local metadata/ranges before extraction: exactly three
   unique fixed root files, no traversal/directories/encryption/ZIP64/unsupported
   compression, overlap or conflicting lengths. Verify actual decompressed length,
   CRC32 and SHA-256, UTF-8/JSON, manifest/types/counts/versions, Parquet schemas,
   IDs/required fields/finite numbers/dates/photos and internal relationships.
6. **Current limits:** no application-imposed archive/expanded-collection byte cap.
   Retain 64 KiB manifest and ZIP32 sizes/offsets (no ZIP64). Bound decompression
   by each validated declared entry size and reject inconsistent output; never
   size allocations from row counts. Resource failures are recoverable before
   live mutation. Removed caps are not a guarantee of arbitrary device capacity.
7. File selection only stages/previews date/producer/counts and new/updated/
   unchanged rows. Explicit Import into collection merges by ID, retains local-only
   records and warns that older matching records can overwrite newer local edits.
   Recheck revision/exact comparison under the DB queue; stale preview requires
   another confirmation, including add/delete races back to the same counts.
8. Before overwriting records, persist immutable `import-recovery-v1:<UUID>` in
   the existing snapshot store and expose `.coffeeos` download after reload.
   No rotation/replacement of recoveries, `tables-v1` or backend metadata. Abort
   before DML if recovery save fails. Coordinate IndexedDB snapshot/SQL COMMIT:
   pre-commit failure rolls both tables back; post-commit abort preserves previous
   durable snapshot, shows committed warning and offers recovery/export.
9. Ordinary IO: Save backup → “Backup ready,” download/separate Share; one import
   picker → preview/confirmation/Cancel, accessible status and retained retryable
   files. Legacy collapsed path reads combined/separate/mixed CSV/Parquet with
   old null/photo/partial-merge rules. No normal CSV export or format selector.

### Acceptance Criteria (Stage 22 Gate)

- Empty/populated/photo/multiple-session/bean-without-session archives round-trip
  exact IDs, relationships, dates/microseconds, finite binary64 values, nulls/empty
  strings and Unicode/multiline text through import/reload; unchanged imports
  duplicate neither records nor recoveries. Signed-zero limitation remains explicit.
- Independently unzip/read generated files using Python zipfile/PyArrow, compare
  schema annotations/counts/hashes/values/binary64 bits and import DEFLATE repack.
  Current TIMESTAMP microseconds use `isAdjustedToUTC=false`, interpreted as UTC.
- Corrupt/truncated ZIP/Parquet, unsupported versions/types, duplicate/path-conflict
  entries, false lengths/DEFLATE output, hashes/count mismatches, orphan IDs and
  invalid required/photo/date/number fields fail before live mutation. Keep files
  retryable; do not silently choose an empty collection or bypass validation.
- Selection/cancel/stale preview/double-submit, failed recovery creation, second
  table insert, SQL COMMIT and post-commit IDB abort are covered. Recovery download
  retains exact original records after reload; committed uncertainty refreshes UI
  without encouraging duplicate import. Missing local-only IDs are not deleted.
- Export/import/recovery/Drive use compatible format/limit rules. Check shared
  configuration and ZIP32 boundary rejection without restoring former 8 MiB/1 GB
  application caps; report untested large-file capacity and measured device memory
  separately from structural format limits.
- Build, `test:backups` on Safari/IndexedDB and Firefox/OPFS, historical IO, populated
  Stage 6 upgrades with separate dependencies when needed, subpath and headers pass.
  Physical Files/Share, photo-heavy memory and native Home Screen checks stay explicit.

### Verification — 2026-10-27 (implementation)

- Normative format/fixture, fflate/license, queued snapshot, strict validation,
  revision-aware merge and immutable recovery implemented. Build/typecheck/diff,
  full Safari 27.2 and both backend archive suites passed. Tests included 27 bad
  archive cases, ten independent malformed PyArrow fixtures, false DEFLATE sizes,
  internal orphans, recovery/commit failures, stale previews, UI Share/retry/reload.
- Independent PyArrow 21/zipfile verified standard entries, hashes, schema,
  microseconds and representative binary64 bit patterns; DEFLATE repack imported
  on both browsers. Populated `2ccf66c` upgrades passed exact data/old backups/
  failed-upgrade preservation, separately installing old/current lockfiles.
  Harness now acquires shared port before rebuilding fixtures.
- Negative zero can normalize to positive zero in pinned DuckDB table import;
  isolated setting/compression probes did not fix it. Numerical zero/representative
  finite precision passed; exact negative-zero sign preservation remains unresolved.

### Verification — 2026-10-27 (absorbed size changes in Stages 23/29)

- Original desktop measurement: 30 distinct photos → 30,821,909-byte archive,
  coarse new Safari/WebKit RSS 2,197,168 KiB. Six photos → 6,169,395-byte STORE /
  4,732,905-byte DEFLATE, ~30ms export/~125ms validation, coarse RSS 1,391,520 KiB.
  RSS includes native/shared memory and fixture generation, not just archive heap.
- Initial 8 MiB cap was raised to 1,000,000,000 bytes in Stage 23 (configuration/
  build checks only, no 1 GB capacity test); Stage 29 subsequently removed local/
  Drive collection caps. Current format/source retain 64 KiB manifest and ZIP32
  checks, not a 1 GB policy. Stage 33 explicitly retained that decision.
- Physical photo-heavy capacity, Files recognition, native save/share/picker,
  Home Screen storage, older Safari and deployed-host checks remain unverified.
  Threshold-sized browser tests above 1 GB are not claimed; no deployment performed.

### Follow-up Verification — 2026-10-28

- R6 exports validate logical readability before download. Healthy data keeps
  format 1; damaged legacy photo bytes use explicit format 2. Archive
  corruption/commit tests remain in place; see Stage 44.

## Stage 24: Google Drive Login & Basic Snapshot Sync

- [x] **Status:** Complete; user accepted 2026-10-27, later native-fetch fix/live small round trip passed.

### Goal

Provide optional real Google authorization and one explicit snapshot/recovery operation,
with offline/local data independent of Google availability.

### Tasks

1. Follow `docs/google-drive-backups.md`: registered public web client from
   `src/driveConfig.ts`, optional nonempty `VITE_GOOGLE_CLIENT_ID` override; no
   secret/manual ID input. GIS browser token flow requests `drive.file`, `openid`,
   `email`, verifies scopes/identity and originally kept tokens/expiry only in
   memory (Stage 41 adds reuse of unexpired authorization between visits).
2. Load GIS only in `drive-auth.html`; preserve main database COOP/COEP. Narrowly
   except only the helper, with a random one-time BroadcastChannel, three-minute
   expiry/cancellation and late-result suppression. Test helper updating an old
   isolation worker without opening a database; never relax main-page isolation.
3. Call stored/injected HTTP transport with `globalThis` as receiver. Native
   browser `fetch` can throw TypeError before networking when invoked as
   `this.transport(...)`; arrow-function mocks alone cannot verify this contract.
4. Discover marked folders/snapshots via app metadata, not names/cached IDs. Order
   latest by server `createdTime` including sub-millisecond ties, deterministic ID
   tie-break. Listing/auth/network errors are failures, never empty history.
5. Connect/Sync now perform exactly one operation: successful nonempty local read
   uploads a new immutable snapshot; confirmed empty both tables recovers latest
   validated cloud backup; both empty/no cloud shows “No Drive backup yet” with no
   empty upload. Unreadable local DB means no transfer. Stage 25 owns current
   paginated history/resumable transfers; original 4 MiB multipart MVP is historical.
6. Snapshot before network and release DB queue. Before empty recovery recheck
   revision/counts under serialized access, including add/delete-to-empty races.
   Abort if data changed; no automatic merge/replace. Reuse atomic import/warnings.
7. Serialize controls, suppress duplicate Connect/Sync and disconnected callbacks;
   reauth resolves one pending operation without new connect-time upload.
   Disconnect clears tokens/account/cloud selections without deleting data/files.
8. Keep normal account/connect/reconnect/sync/disconnect UI. Stage 26's temporary
   test panel was retired in Stage 28; simulated helpers stay under `tests/`.
   Preserve Stage 2 startup diagnostics and Stage 25 opt-in Drive diagnostics.

### Acceptance Criteria (Stage 24 Gate)

- Native browser regression sends the client's actual transport receiver through
  native fetch to a localhost fixture; no receiver TypeError. Run in Safari and
  Firefox, and Chrome only when authorized. Mocks do not satisfy this regression.
- Real-service login followed by authenticated history succeeds while database
  isolation persists. Distinguish API/firewall/connectivity errors from JS failures;
  verify mocked success cannot mask a broken native transport.
- Connection behavior table, serialization, failed/expired/denied/blocked/cancelled
  auth and late callbacks pass. Failed storage/cloud reads never infer emptiness.
  Empty recovery rechecks revision; rollback and committed-warning paths stay intact.
- Real fixture upload/download validates exact archive/schema/relationships. A
  full cross-profile restore/reload is a separate required service path; record
  acceptance versus actual coverage, never infer it from a same-profile preview.
- No credentials/email/collection/file/session URLs in reports, logs or storage.
  Routine offline brewing/file imports work after auth failure/disconnect.
- Build, helper isolation/static-subpath tests, backup regressions and populated
  Stage 6 upgrades pass. Public release approval/physical iOS remain separate gates.

### Verification — 2026-10-27 (MVP, Stages 26/28)

- Safari 27.2/IndexedDB and Firefox/OPFS passed 16 simulated adapter checks, actual
  DuckDB photo/session precision round trips (~8.3 KiB archives), empty-recovery
  races/rollback/reload, denial/duplicates/layout. GIS/helper simulation and
  previous-worker/static-host helper exception passed. `abcddcd` populated upgrades,
  backups, build/diff/headers/subpath passed; mocks did not establish Google success.
- Temporary diagnostics tested rollback-only pinned round trip with unchanged
  revision/recoveries; removed from normal UI in Stage 28. Registered public client
  shipped; `a0a427d` populated upgrades and bundle checks confirmed no manual ID,
  test buttons/fake-token fixtures. Live localhost attempt was cancelled by user;
  rejected restart/production-origin override did not run, no account settings changed.
- User privately tested/accepted Stage 24; device/account details unspecified.

### Verification — 2026-10-27 (Stages 34–36 native-fetch fix/live evidence)

- Later full-workflow login failed before history requests. Native Chrome probe:
  ordinary-object receiver threw TypeError, global receiver reached Drive (401
  using an invalid placeholder); CORS OPTIONS returned 200. Firewall reachability
  confirmed separately. Earlier HTTP 308 suspicion was not reproduced, no redirect
  change made. Fixed stored transport to invoke with `globalThis`.
- All 30 adapter checks, including localhost native receiver regression, passed
  in authorized isolated Chrome 156, Safari and Firefox; Safari/Firefox full Drive
  and populated `0fb9a4d` upgrades passed exact data/backups/recoverable failures.
- User reconnected and reported no Drive backup/no empty upload, confirming live
  authenticated history. Auto-review rejected an earlier tool-driven Sync retry
  lacking explicit payload/destination authorization; no upload executed then.
- With later explicit approval, prepared one synthetic bean/session/generated 16px
  JPEG archive (8,856 bytes, null/zero/binary64/microsecond fields). User reconnected
  and reported upload success; remote size/hash passed. Pinned HTTP 200 download
  validated, SQL comparison showed exact unchanged tables/photos/revision/recoveries.
  Preview did not apply restore; authorized test file retained in dev-account Drive.
- An initial development Chrome RuntimeError cleared on ordinary reload preserving
  original empty data; no reset/storage deletion used. Final Chrome OPFS reload
  retained exact synthetic CSV/photo/dates; tokens appropriately cleared. Build/diff,
  main/helper headers and eight relative production resources passed. No deployment.
- User accepted 24/25/33 (Stage 36). Live Safari OAuth, cross-profile recovery,
  live merge/replace, large/interrupted/expired-token transfers, physical iOS/Home
  Screen, Safari OPFS and deployed-build behavior remain unverified by this evidence.

### Follow-up Verification — 2026-10-28

- R2 automatic empty recovery enters an explicit local apply phase. Stage 44
  actual-view Cancel/Disconnect tests cover staging, snapshot/commit boundaries
  and durability failures on both backends.

## Stage 25: Complete Google Drive Backup & Recovery Workflow

- [x] **Status:** Complete; user accepted 2026-10-27 after Stage 35 fix, remaining service/device limits retained.

### Goal

Extend basic sync with complete history, resumable transfers and explicit recoverable
merge/replacement, preserving existing records and cloud snapshots.

### Tasks

1. Discover all eligible app-marked completed/non-trashed snapshots account-wide,
   including moved files and paginated history. Select marked upload folder stably
   across simultaneous creation/renames/moves; cached IDs are hints, no unrelated
   name-only adoption or deletion of duplicate folders. Preserve old app markers.
2. Order by server upload time/ties and label “Most recently uploaded.” Capture
   previous latest before connect upload and keep it the default restore choice;
   label new upload separately. Let user choose older files explicitly, never
   silently substitute for corrupt/unsupported backup. Pin file ID and validated bytes.
3. Upload immutable bytes/backup ID in 1 MiB resumable chunks, progress/cancel,
   confirmed-offset probes and bounded transient/rate-limit retry/backoff. Reconcile
   ambiguous completion by backup ID before any second POST; verify final size/hash.
   Keep unfinished uploads out of history and never claim an unconfirmed result.
4. Handle quota/revoked/expired/offline/missing-session states. Same-account user
   reauth resumes the pending operation once, without connect-time duplication.
   Preserve the cap-removal decision in Stage 22, ZIP32/manifest/actual-length
   validation and recoverable resource failures; configured format is not capacity proof.
5. Restore selection downloads/validates/previews before mutation. Default Merge
   adds/updates IDs, retains local-only records and discloses older-value overwrite.
   Explicit Replace identifies snapshot/removal counts and requires a deliberate
   Replace local collection confirmation, including valid empty snapshots.
6. Under serialized DB access recheck revision/exact comparisons and reconfirm
   stale previews. Before replacement save durable immutable local recovery; if
   it fails, abort. Stage both tables and apply atomically with coordinated SQL/
   snapshot commit, original identity/lock/backend; no empty intermediate state.
7. Respect pinned DuckDB FK behavior, including the stale reverse FK catalog from
   the existing bean-delete table rename. Use the validated rollback-safe temporary
   constraint-holder/recreate-identical-tables transaction only for explicitly
   confirmed, recovery-protected replacement; never recreate the database/storage.
8. Pre-commit errors roll back exact original tables; post-commit uncertainty
   refreshes data, retains recovery and offers backup guidance. Do not retry local
   destructive work after ambiguous commit or automatically upload after restore.
9. Account switching clears old authorization/operations/selections and requires
   confirmation before sending the local collection to the new account. Preserve
   originally no remembered authorization or secret preferences (Stage 41 adds
   unexpired-token reuse). Disconnect is non-destructive;
   explain revoking Google's grant separately. Offline file/brew flows remain usable.
10. Opt-in `?drive-debug=1` diagnostics only: safe phase/status/exception locations,
    copy report and read-only local snapshot/rollback-only staging comparison.
    Exclude tokens/email/contents/file IDs/SQL/session URLs/raw free-form messages.
    Ordinary visits expose no debug global/output. No diagnostic upload/import/
    replacement/recovery creation. History refresh retains completed operation status.

### Acceptance Criteria (Stage 25 Gate)

- Adapter checks cover pagination/ties/multiple folders/moves/concurrent uploads,
  lost responses, chunks/probes/retry/cancel/expired sessions/reauth, quota and
  delayed callbacks. One operation never duplicates verified snapshots or sends
  data to an unconfirmed different account. Include Stage 24's native fetch test.
- Pinned preview is stable despite history refresh. Merge retains local-only IDs;
  confirmed Replace adopts exactly selected snapshot. Local changes force renewed
  confirmation; unchanged/repeated action is idempotent, cancellation never mutates.
- Inject recovery save/removal/insertion/SQL COMMIT/snapshot save failures on both
  backends. Verify exact rollback/reload, immutable recovery download, stale-FK
  runtime handling and visible committed-warning exports. Failed CHECKPOINT does
  not establish post-reload durability; separately verify later healthy flush.
- Diagnostics ordinary/opt-in paths and injected packaging failure preserve exact
  records/revision/recoveries across reload. Private sentinels/IDs/raw errors stay
  out of output, including V8's first stack-message line. Local checks never upload.
- Full Safari/Firefox Drive workflow, build, backups and populated Stage 6 upgrades
  pass. Compare real-service history/upload/download separately from simulated
  multi-chunk/interruption/account switching/merge/replacement/recovery evidence.
- Physical iPhone/Home Screen authorization/background/capacity, cross-profile
  recovery and deployed headers are reported explicitly; no continuous/background
  sync, automatic conflict resolution or retention cleanup is implied.

### Verification — 2026-10-27 (absorbed Stage 33)

- Implemented history/folders/pinned previews, resumable transfer, restore/recovery
  and switching. 26 simulated adapter checks + complete Safari/IndexedDB and
  Firefox/OPFS workflows passed. Raw transfer fixture 6 MiB+1 byte; photo archives
  ~8.3 KiB. These do not establish large-photo/physical iOS memory capacity.
- Populated Safari upgrade from build preceding `0fb9a4d` and Firefox/OPFS from
  `0fb9a4d` passed exact records, old backups, failed startup and transactional
  restore/recovery/reload. Runtime probes confirmed stale reverse FK catalog and
  rollback-safe constraint-holder workaround with identical recreated table schemas.
- Recovery failure/removal/insertion/commit/snapshot rollback, local-only modes,
  stale reconfirmation, committed-warning export and later healthy flush passed.
  Forced OPFS CHECKPOINT failure does not promise durability after reload.
- User subsequently reported live post-login failure; mocked success did not close
  that gate. Stage 35 fixed native receiver behavior; actual history/small live
  upload/download and acceptance evidence are consolidated in Stage 24 above.

### Verification — 2026-10-27 (absorbed Stage 34 and final acceptance)

- 29 simulated checks/full workflows and opt-in diagnostics passed on both browsers:
  no debug global ordinarily, exact read-only local compare, injected packaging
  failure, sanitized reports and unchanged records/revision/recoveries after reload.
  V8 raw stack-message filtering and upload-result preservation after history
  refresh were fixed and regression checked. `0fb9a4d` populated upgrades passed.
- Native receiver fix brought adapter count to 30 in all three browsers; full
  Safari/Firefox workflows and sequential populated upgrades passed. User accepted
  Stages 24/25/33 after real 8,856-byte upload/pinned validated download.
- No real multi-chunk/interrupted/expired-token transfer, fresh-profile recovery,
  live explicit merge/replace or cross-device background test is claimed. Physical
  iOS/Home Screen, Safari OPFS and deployed workflow remain unverified. Testing-mode
  Google use does not establish public consent approval. No deployment performed.

### Follow-up Verification — 2026-10-28

- R2 local recovery outcomes remain visible and refresh views; R4 switch
  confirmation is independent of credentials; R5 editor conflicts protect
  imported records. See Stage 44.

## Stage 30: Public Privacy Policy, About Overlay & Readable Homepage

- [x] **Status:** Complete locally; deployment/Google approval and physical iOS pending.

### Goal

Expose accurate app/privacy information without login, JavaScript or a working database,
and let in-app users read it without losing work.

### Tasks

1. Supply standalone `public/privacy.html`/shared CSS: app identity/effective date,
   local records/photos/recovery, optional Google identity/Drive transfers,
   ephemeral tokens, hosting, retention/deletion/revocation/security limits and
   user-approved GitHub project contact. Keep disclosures consistent with behavior.
2. Header About & privacy opens same-document native dialog, shared policy text,
   scrolling content/persistent Back, Escape, focus containment/explicit return,
   retryable loading errors and preserved active tab/drafts. No DB/network auth needed.
3. Initial `index.html` visibly includes app name/journal description, local/optional
   Drive explanation and relative `./privacy.html` link with noscript guidance.
   Keep it during loading/failure; successful startup replaces it with the app.

### Acceptance Criteria (Stage 30 Gate)

- Plain HTTP client reads description/privacy link from production homepage;
  standalone policy works without scripts/login/DuckDB. Blocked/pending DB cannot
  hide the policy; normal startup removes fallback and retains About/navigation.
- Policy/overlay text matches. Back/Escape/retry, focus containment/return, drafts/
  active tab/record persistence and same-document behavior pass. At 393px, no
  overflow; Back/link remain touch-sized and Back stays visible while scrolling.
- Test script-blocked and actual scripts-disabled behavior separately; CSP does
  not exercise native noscript rendering. Build/Safari/Stage 6 startup upgrades,
  subpath assets/isolation pass; public hosting/Google approval require own evidence.

### Verification — 2026-10-27 (includes Stage 31)

- Policy checked against implemented disclosures and official Google/GitHub
  guidance during implementation; no blanket zero-information claim. Build/full
  Safari and production public/overlay focus/draft/reload/offline-retry checks passed.
  Explicit Safari focus return fixed; screenshot inspected. No dependencies changed.
- Crawler follow-up passed plain HTTP and script-blocked Safari initial view,
  policy navigation, narrow layout, pending/failed storage, successful app startup.
  Native scripts-disabled noscript rendering not exercised. Populated `27e039b`
  Safari/IndexedDB + Firefox/OPFS upgrades passed exact records/backups/recoveries
  and injected failures; transient local Parquet error passed unchanged rerun.
- Build/diff, relative policy/assets/manifest/icons and dev/preview headers passed.
  No deployment/Google Console changes or approval claimed. Physical iOS/Home
  Screen, live host reachability and storage lifecycle remain unverified.

## Stage 32: Edit Beans from Swipes & Actions Menu

- [x] **Status:** Complete; Safari/IndexedDB + Firefox/OPFS upgrade checks passed, physical iOS pending.

### Goal

Edit beans in the shared form while preserving identity, photos and all linked brews.

### Tasks

1. Right swipe reveals yellow Edit, left reveals Delete; three-dot menu offers
   both, including expanded history. Apply Stage 7 dismiss-first interaction:
   reverse swipe closes before revealing opposite action; surface tap only dismisses.
2. Edit opens/focuses prefilled form at top with Save/Cancel. Cancel/Escape exits
   without mutation and completion restores add mode. Preserve photo preparation
   cancellation and explicit native empty-date normalization.
3. Update non-key fields without `UPDATE ... RETURNING id`: pinned DuckDB rejects
   that form for referenced parents. Select result under same serialized queue
   after transaction. Preserve ID/created_at/linked sessions; never insert on missing ID.
4. No-op edit retains name whitespace, null dates/photos and timestamp precision.
   Rollback retains draft for retry; committed flush warning exits edit mode and
   refreshes without inserting a duplicate. Guard repeated submissions.

### Acceptance Criteria (Stage 32 Gate)

- Edit from collapsed/expanded/menu and both swipe directions works without
  toggling history. Visible actions dismiss on tap/reverse swipe; next gesture
  activates normally, action buttons remain usable. Non-writing gestures preserve data.
- No-op save compares full CSV exactly, including microsecond creation timestamp/
  whitespace and every sibling/session value. Edit name/dates/photo replacement/
  removal, cancel while decoding, Cancel/Escape and blank/missing IDs all pass.
- Inject write/commit/snapshot errors: rollback/reopen/retry updates exactly once;
  committed warning refreshes and exits. Test Safari empty optional date input
  via native value reset, keeping validation enabled.
- Photo-inclusive form fits 393×852 with simulated safe areas, 320×568 has no
  horizontal overflow, Save/Cancel ≥44px. Build/Safari/Stage 6 upgrades/old backups/
  subpath/headers pass; physical/device/host gaps remain explicit.

### Verification — 2026-10-27 (includes Stage 37 interaction fix)

- Full Safari 27.2, focused bean-edit cases and populated `4d31002` upgrades
  passed Safari/IndexedDB + Firefox/OPFS: exact CSV/no-op/linked data, all edits/
  photos, rollback/retry/warnings, old backups and failed startup preservation.
- Runtime probe confirmed UPDATE without RETURNING works for referenced beans.
  Safari date probe identified empty segmented input normalization; fixtures and
  nullable prefill reset native value explicitly without disabling validation.
- Geometry/screenshot `.cache/bean-edit-safari.png`, build/diff/headers/eight
  resources passed. Stage 37 Safari/full populated upgrade added fresh-tap and
  close-before-opposite regressions (see Stage 7); Firefox not rerun for that fix.
- Transient local Parquet errors passed unchanged reruns. Safari OPFS, native
  touch/keyboard, Home Screen/storage lifecycle and deployed-host checks remain
  unverified. No normal user collection changed and no deployment performed.

### Follow-up Verification — 2026-10-28

- R1 bean edits/deletes share coordinated commit handling, R3 warnings are
  visible outside the editor, and R5 original-record checks preserve stale
  drafts. See Stage 44 Safari and upgrade evidence.

## Stage 38: Consolidate Feature Requirements & Regression Gates

- [x] **Status:** Complete; documentation compaction and build checks passed.

### Goal

Fold repair sessions into the original feature stages so their instructions and
acceptance criteria prevent repeating the bugs while preserving dated evidence.

### Tasks

1. Consolidate repair/retry/implementation-duplicate stages into their feature
   owners; retain historical numbers, dates, acceptance and verification limits.
2. Replace superseded unsafe fallback, stale UI sizing/caps and pending statuses
   with current requirements, while distinguishing historical checks from new gates.
3. Put failure causes, specific regression scenarios and applicable test commands
   beside original tasks. Keep future numbering sequential, starting at Stage 39.
4. Check stage mapping, required structure, preserved contract/coverage limitations,
   diff and build. Change documentation only; claim no new runtime/browser results.

### Acceptance Criteria (Stage 38 Gate)

- Every original stage number 1–37 remains either a feature stage or a mapped
  completed/retired historical entry; none is renumbered/reused. Cross-stage review
  findings live with owners. Every active feature stage has status, Goal, Tasks,
  Acceptance Criteria and dated Verification.
- Original storage/startup/date/commit, mobile layout/keyboard, swipe-dismissal,
  native-fetch and restore/diagnostics defects have explicit owner-stage tasks
  and failure/regression gates. No active instruction reinstates unsafe fallback,
  obsolete backup caps or a superseded editor interaction.
- Preserve known negative-zero/scaled-target limits, measured archive sizes,
  user acceptance and unverified live/device/upgrade paths. Newly strengthened
  criteria do not retroactively claim tests were run.
- `uv run npm run build` and `git diff --check` pass. Only `PLAN.md` changes;
  application/storage/format/identity/dependencies/hosting remain unchanged.

### Verification — 2026-10-27

- Consolidated 37 stage records into 18 feature stages and 19 numbered historical
  entries, also mapping the cross-stage review; this documentation update is Stage 38.
  Moved causes/regression gates into feature owners; preserved acceptance dates,
  actual test evidence, superseded behavior context and explicit coverage gaps.
- Structure checks passed: all 38 numbers accounted for once, every history owner
  resolves to a retained feature stage, and every feature/update has checked status,
  Goal, Tasks, stage gate and dated Verification. Plan reduced from 3,245 to about
  1,200 lines (63%); no full duplicate repair specifications retained.
- Checked current archive specification/source for cap removal and native transport/
  startup handling against consolidated requirements. `uv run npm run build` and
  `git diff --check` passed; Node resolves inside this project's `.venv`. Only
  `PLAN.md` changed. No new Safari/Firefox/Chrome, physical iOS, live Google,
  populated-upgrade or deployment pass is claimed by this documentation update.

## Stage 39: Simplify Backup Details & Prioritize Google Drive

- [x] **Status:** Complete locally; Safari checks passed, physical iOS pending.

### Goal

Keep Drive backup selection and upload feedback concise and readable, with cloud
backup first and clearly named local backup options below.

### Tasks

1. Remove the full Drive file ID from dropdown labels while retaining upload date,
   exact byte count and the most-recent marker. Keep IDs as option values.
2. Format the Uploaded message size in bytes, KB, MB or GB as appropriate.
3. Show the upload result once in the existing live status; remove its duplicate
   grey hint. Preserve backup transfers, verification, selection and stored data.
4. Place Google Drive backup before all local options. Rename the local sections
   to “Save local backup” and “Import local backup”, including the save button and
   recovery guidance that references the import section.

### Acceptance Criteria (Stage 39 Gate)

- Dropdown labels contain the existing date, byte count and most-recent marker
  without file IDs; selecting and restoring the previous snapshot still works.
- Completed uploads show one status message with a human-readable size and the
  existing capture date, record counts and manual-sync guidance.
- DOM/visual order places Google Drive first, followed by the existing local
  options. Local section titles/save button use the explicit local labels;
  navigation, local file workflows and Drive controls still work.
- Build, Safari app/Drive regression checks, isolation headers and production
  subpath assets pass. Record any environment limitations explicitly.
- No storage identifiers, backup formats, dependencies or deployment change.

### Verification — 2026-10-27

- `uv run npm run build`, `git diff --check`, full `test:safari` and `test:drive`
  passed in desktop Safari 27.2 using isolated localhost automation sessions
  (IndexedDB). Drive checks used simulated Google authorization/transport and
  covered snapshot selection, restore, exact records/photos/precision, failed
  writes, recovery backups and reload persistence.
- Focused Safari display probe passed: dropdown retained date/exact bytes/marker
  and ID value; one live Uploaded status showed `5 KB` for 4,956 bytes; a second
  upload kept the previous snapshot selected. Size checks passed for bytes, KB,
  MB, GB and decimal rounding. Dev/preview isolation headers, relative production
  assets and Safari `/CoffeeOS/` production startup/navigation passed.
- UI text/presentation only; no storage, format, startup, dependency, service-worker
  or deployment change, so no new populated-build upgrade run was required.
  Physical iOS/Home Screen, live Google and deployed-host checks were not run;
  no new Firefox/OPFS or populated-build upgrade pass is claimed.
- Ordering/label follow-up passed build, diff checks and full `test:safari`
  again, including local backup imports/exports and persistence. Focused desktop
  Safari checks confirmed cloud-first DOM/visual order, exact local titles/save
  button, Drive connect/sync and previous snapshot selection on localhost; the
  production `/CoffeeOS/` preview also passed ordering/labels/navigation, relative
  assets and isolation headers. Physical iOS and live Google remain unverified.

## Stage 40: Skip Unchanged Drive Backups & Separate Backup Cards

- [x] **Status:** Complete locally; Safari/IndexedDB and Firefox/OPFS checks passed, live Google and physical iOS pending.

### Goal

Avoid uploading unchanged collections, including those backed up before content
hashes existed, and restore the gap below the Google Drive card in I/O.

### Tasks

1. Fingerprint captured logical records with SHA-256 and a versioned, deterministic
   encoding: fixed table/column order, rows sorted by ID, exact strings/nulls,
   microsecond timestamps and IEEE-754 doubles. Ignore archive identity/dates/layout.
2. Store the optional fingerprint in Drive app metadata and verify it after upload.
   Compare the latest completed cloud snapshot before packaging/uploading; show an
   explicit unchanged result. Validate/download/hash older snapshots without this
   metadata. Stop on comparison failures; never replace old backups or local data.
3. Preserve newest-snapshot recovery semantics: a match to an older backup alone
   does not suppress a new upload. Keep cancellation, account scoping, capture-time
   consistency and upload reconciliation. No persistent cache or format migration.
4. Put 24px below the first Drive card. Document behavior and add focused hash,
   unchanged/changed/legacy/failure/reload and card-spacing regressions.

### Acceptance Criteria (Stage 40 Gate)

- Consecutive unchanged syncs and a reloaded collection create no new upload;
  new metadata avoids archive downloads. Existing hashless backups compare after
  validation. Real edits upload once, with older history and selection preserved.
- Parquet row order/compression, capture dates and archive IDs do not affect the
  fingerprint. Every column, numeric precision, microseconds, null/empty/text/photo
  differences affect it; stable blocks cover more than 256 records.
- Failed reads/listing/checksums/validation and cancellation preserve records and
  prevent uploads; failed upload verification never retries with a new archive.
  Empty recovery, merge/replace and old CSV/Parquet/archive imports remain intact.
- Drive/local cards have at least 24px separation at phone width; no horizontal
  overflow. Build, Safari app/Drive checks, subpath assets/isolation and populated
  previous-build IndexedDB/OPFS upgrades pass, with environment gaps recorded.
- Keep all storage identifiers, schema/archive contracts, dependencies and origin.

### Verification — 2026-10-27

- `uv run npm run build`, `git diff --check`, full `test:safari`, Safari and
  Firefox `test:drive`, and Safari `test:drive:diagnostics` passed. Drive transport
  and Google authorization were simulated; no live Google pass is claimed.
- Fingerprint checks passed for every one of the 18 stored fields, adjacent
  high-precision doubles, microsecond timestamps, null/empty/literal-null strings,
  Unicode/multiline values, photos, reordered/compressed Parquet and 257-row blocks.
  Signed-zero fixture passed; existing Parquet normalization limits remain unchanged.
  A reused temporary path exposed DuckDB's cached Parquet metadata during testing;
  unique virtual filenames fixed it, and failed-read cleanup/retry passed.
- Unchanged syncs skipped upload/download with metadata, including after reload;
  hashless archives downloaded/validated and skipped upload. Changed collections
  uploaded once, previous selection/history stayed available, and restoring older
  contents uploaded when the newest backup differed. Corrupt downloads, mismatched
  metadata, incomplete history, hashing failures and cancellation preserved records
  without uploads. New hash metadata is checked on completion/reconciliation.
- Populated previous-build `642d9ee` upgrades passed in isolated desktop Safari
  27.2/IndexedDB and Firefox/OPFS at the same `/CoffeeOS/` origin/profile. Exact
  records/photos/relationships, old CSV/Parquet imports, old/new logical hashes,
  merge/replacement/recovery and reloads passed. Injected startup/permission/worker
  failures preserved durable bytes and showed recoverable errors. Firefox's
  focused archive suite also passed historical archives and invalid-file rejection.
- At phone width, Drive/local cards had at least 24px separation with no horizontal
  overflow. Production subpath assets/startup and dev/preview isolation headers
  passed, including the helper exception and prior isolation-worker update.
- No storage identity, schema/archive format, dependency, origin or deployment
  changed; no normal user collection was used. Safari OPFS, physical iOS/Home
  Screen/storage lifecycle, live Google and deployed-host checks remain unverified.

## Stage 41: Reuse Unexpired Google Drive Authorization Between Visits

- [x] **Status:** Complete locally; Safari/IndexedDB and Firefox/OPFS checks passed, live Google and physical iOS pending.

### Goal

Avoid repeating Google account selection while Google's existing access token
remains valid, preserving explicit transfers and all local records/backups.

### Tasks

1. Cache the verified token/account, original expiry and backup-enabled choice in
   a versioned, app-path/client-scoped localStorage value. Keep Google's supplied
   lifetime and existing 30-second margin; never extend it or request a refresh token.
2. Restore valid authorization without a popup, network request or automatic sync.
   Reverify the restored account before the first Drive operation. Clear expired,
   malformed, incompatible-client, revoked or mismatched credentials safely.
3. Remove the cache on Disconnect/Switch account, stop work on cross-window
   connection changes, preserve switch confirmation over reload, and tolerate
   blocked/full credential storage without changing collection persistence.
4. Update privacy/help text and add focused reload/reuse, expiry, rejection,
   identity, cancellation and storage-failure checks. Run build, Safari app/Drive
   checks, production subpath/isolation checks and populated previous-build
   IndexedDB/OPFS upgrades. Record live/device/environment gaps.

### Acceptance Criteria (Stage 41 Gate)

- Reopening restores an unexpired connection without requesting another token;
  explicit sync/history uses it after identity verification. Reuse retains the
  original expiry, and opening alone never uploads/downloads/restores records.
- Expired/malformed/wrong-client cache entries cannot authorize requests; Google
  rejection or account mismatch clears credentials before a transfer. Transient
  verification failures preserve the collection and allow retry without a popup.
- Disconnect/switch remove remembered credentials. Pending switch confirmation
  survives reload. Wrong-account renewals/cancelled late callbacks never persist
  or transfer data. Blocked/full localStorage leaves memory authorization usable.
- Tokens/account details stay out of database/backups/logs; clear only the new
  credential key. Preserve all database identities, records/relationships/units,
  dates/nulls/precision, old CSV/Parquet imports, backend selection and origin.
- Build, focused authorization and Safari regressions, relative subpath assets,
  isolation headers and populated prior-build IndexedDB/OPFS upgrades pass, with
  failed-startup preservation verified and remaining coverage gaps explicit.

### Verification — 2026-10-27

- `uv run npm run build`, `git diff --check`, Safari `test:drive` and
  `test:safari`, and Safari/Firefox `test:drive:authorization` passed. Desktop
  Safari 27.2 used isolated automation sessions; Firefox used a separate test
  profile with external services/traffic disabled. Google authorization and
  transport were simulated; no normal user profile or collection was used.
- Focused authorization checks passed: actual reload retains valid authorization
  and exact records without automatic Google requests/transfers; explicit history
  verifies identity once without a popup and keeps the original expiry. Tests
  cover expiry-timer removal, malformed/wrong-client/expired cache, transient
  verification retry, revoked tokens, Drive 401 invalidation, wrong-account
  renewal rejection, same-account resume, switch confirmation over reload,
  Disconnect, cancelled late verification, simulated cross-window storage events
  and back/forward-cache events, denied reads and quota failures. In-memory
  requests remain usable after cache writes fail, with a visible retention hint.
- Populated upgrades from prior build `fa42a52` passed in the same isolated
  profile/origin at `/CoffeeOS/` for Safari/IndexedDB and Firefox/OPFS. Exact
  records/photos/relationships/dates/nulls/precision survived replacement/startup
  and reload. Historical CSV/Parquet imports, archive merge/replacement/recovery
  and write rollback passed. Injected schema/metadata/permission/worker startup
  failures preserved durable data and exposed recoverable errors without an empty
  collection; reload recovered the original records.
- Built production `/CoffeeOS/` Safari probe passed restored-token use, original
  expiry, no automatic Google access, account verification without a popup,
  Disconnect/reload, navigation and relative assets. `drive-isolation.mjs` passed
  the helper/worker boundary and dev/preview main/helper COOP/COEP checks.
- No database identifiers, schema, archive format, dependencies, origin or
  deployment changed. Credentials are confined to the new app-path/client cache,
  excluded from collection/backup/diagnostic code paths, and documented in the
  privacy policy/help. Expired stored credentials are removed on next open if the
  app was closed or browser timers were suspended.
- Reviewed Google's browser token model and token-handling guidance: use the
  returned lifetime, obtain fresh authorization from a user gesture after expiry,
  and handle revocation. Persistent browser storage retains its same-origin
  script-access exposure; documentation now discloses it.
- Live Google renewal/revocation, Safari OPFS, actual browser-restart cookie/token
  lifecycle, physical iPhone/iPad/Home Screen/storage lifecycle and deployed-host
  behavior remain unverified. No deployment or Google Console change performed.

### Follow-up Verification — 2026-10-28

- R4 switch intent survives the pre-authorization reload gap and token
  expiry/invalidation. Unretainable switches keep the current connection with a
  recoverable error; see Stage 44 storage-failure checks.

## Stage 42: Direct Touch Feedback & Finger-Tracking Row Swipes

- [x] **Status:** Complete locally; desktop Safari/Firefox checks passed, physical iOS feel pending.

### Goal

Make brew and bean rows react on contact and follow horizontal finger movement
while preserving native vertical scrolling, explicit actions and stored records.

### Tasks

1. Replace release-only swipe recognition with shared pointer tracking: immediate
   pressed feedback, a small direction threshold, live transforms without easing
   during drag, bounded end resistance and animated open/closed settling.
2. Preview the revealed action during dragging, but keep it inert until release.
   Preserve bean Edit/Delete directions, reverse-to-close, menus, keyboard access,
   tap-to-edit/expand/dismiss, and the existing 40px reveal threshold.
3. Preserve vertical scrolling/pinch zoom, scrollable expanded bean histories,
   text selection, and reduced-motion support. Cancel safely on pointer loss,
   multi-touch/cancellation without accidental activation; prevent native image
   dragging from interrupting row tracking.
4. Verify intermediate movement before release, press/scroll/cancel/reversal,
   action/tap separation and unchanged data in isolated Safari, plus existing
   editor/delete regressions and production subpath/isolation checks.

### Acceptance Criteria (Stage 42 Gate)

- A row highlights on contact and moves with horizontal input before pointerup;
  the revealed control tracks the exposed edge and cannot activate mid-drag.
  Dragging has no transform transition; release settles to the intended action.
- Small drags return to their prior state; reverse swipes close existing actions
  without switching sides in one gesture. Cancellation/lost capture/multi-touch
  restore prior state and remove temporary styles without editing/deleting data.
- Vertical gestures preserve scrolling and do not reveal actions or open editors.
  Normal taps, menu/keyboard controls, expanded history interaction and selection
  remain usable. Touch targets/phone layouts and reduced motion remain intact.
- Build, focused Safari gesture checks, existing edit/delete/data checks and
  production `/CoffeeOS/` assets/COOP/COEP pass. Record physical-device limitations.
- No storage/startup/dependency/service-worker/format/origin changes. Preserve all
  IDs, relationships, record fields/units/dates/nulls/precision and old backups.

### Verification — 2026-10-28

- `uv run npm run build`, `git diff --check` and full `test:safari` passed on
  desktop Safari 27.2 in isolated automation sessions. Shared row tracking now
  highlights on contact, locks horizontal intent after 5px, follows the finger
  without an easing transition and settles after release with the existing
  40px threshold. No swipe invokes Edit/Delete directly.
- New `swipe-row-checks.mjs` runs in Safari smoke and populated-upgrade suites.
  It checks exact intermediate 8/32/60px offsets before release, pressed state,
  inert action previews, short/reverse drags, bounded overscroll, cancellation,
  surface capture loss versus child capture handoff, second-pointer cancellation,
  vertical-axis locking, menus/Escape, tap-to-edit/expand, selected history text,
  native-image-drag prevention, and byte-identical CSV/records after interaction.
  Trusted Safari mouse-pointer actions also verify live tracking/capture across
  separate down/move/up commands; touch/multitouch events are simulated.
- Safari/IndexedDB and Firefox/OPFS suites passed populated build replacement
  from `35ab417` at the same isolated `/CoffeeOS/` origin/profile. Existing
  session/bean edit and delete tests passed: unchanged field fidelity, rollback,
  retry, duplicate-submit guards, histories, committed-write warnings and reload.
  Prior CSV/Parquet/archive imports and recovery remained readable; injected
  startup/permission/worker failures preserved stored data with recoverable errors.
- Firefox's final focused gesture checks passed with reduced motion enabled only
  in the isolated test profile: direct dragging and zero-duration release settling
  both work. The production-subpath/isolation suite and direct dev/preview header
  checks passed; relative assets and helper-only header exception are preserved.
- This update changes row interaction/CSS only; collection storage, startup,
  dependencies, service worker, backup formats, identifiers, origin and deployment
  are unchanged. No normal browser profile or user collection was used.
- Physical iPhone/iPad touch feel, real pinch/scroll arbitration, Home Screen
  behavior, Safari reduced-motion settings and deployed-host behavior remain
  unverified. Desktop pointer automation is not a physical iOS acceptance pass.

## Stage 43: Codebase Review & Follow-up Remediation

- [x] **Status:** R1–R7 and both investigations implemented; final acceptance passed in Stage 45.

### Goal

Address the correctness, data-preservation and performance findings in
[the 2026-10-28 codebase review](docs/code-review-2026-10-28.md). The report
contains source locations, causes, reproduction steps, observed results, owning
stages, fix directions and individual regression gates. This review did not
change application behavior. Remediation is implemented in Stage 44; its final
acceptance gate passed in Stage 45. See [the handover](docs/remediation-handover-2026-10-28.md).

### Tasks

1. [x] Review the current application, including uncommitted Stage 42 changes,
   inspect storage/backup/Drive/UI failure paths, run existing Safari checks and
   reproduce actionable findings in isolated sessions. Preserve existing edits.
2. [x] **R1 / P1 — fix first:** Use coordinated SQL/IndexedDB commit handling for
   ordinary writes, cascading bean deletion and legacy imports. A rejected SQL
   commit must never publish a changed durable snapshot. Preserve committed-write
   warning semantics and revision accounting. Extend the owning storage/edit/IO
   regression tests with the missing IndexedDB COMMIT-failure cases.
3. [x] **R2–R3 / P2:** Make empty Drive recovery's apply/commit phase explicit;
   cancellation must not conceal committed local records or skip view refresh.
   Move bean-deletion durability warnings outside the hidden editor/removed row.
4. [x] **R4 / P2:** Preserve the account-switch confirmation requirement when
   reloading before authorization and when an unenabled credential expires or
   is invalidated. Keep the choice independent of expiring token material.
5. [x] **R5 / P2:** Detect stale bean editor saves atomically after an import
   changes the edited record; preserve drafts and require an explicit conflict
   decision. Audit the analogous asynchronous-import/session-editor interaction.
6. [x] **R6 / P2:** Reconcile legacy photo acceptance with archive readability.
   Reject inconsistent new input while providing a data-preserving path for
   already-stored/previously-exported values. Never silently strip photos or
   make existing collections inaccessible by tightening startup validation.
7. [x] **R7 / P2:** Load/render histories on demand and defer hidden-view work.
   Preserve all stored history, ordering, counts, navigation and swipe behavior.
   Measure collapsed DOM size and refresh time against the review's fixture.
8. [x] Investigate the two explicitly unverified areas in the report: full
   recovery-payload scans during startup and post-instantiation worker failures.
   Record measured results and either a regression/fix or a justified disposition;
   do not assume they are covered by startup/small-fixture tests.
9. [x] After implementation, update owning-stage verification and this stage's
   status. Run relevant Safari regressions and populated previous-build upgrades
   for both IndexedDB and OPFS, including historical imports and failed-upgrade
   preservation. Keep device/live-service gaps explicit.

### Acceptance Criteria (Stage 43 Gate)

- R1 failure injections cover bean/session add, update and delete, linked bean
  deletion, and CSV/Parquet imports. Pre-commit failures preserve exact live and
  durable data after reload; post-commit durability failures produce visible,
  accurate warnings without duplicate retries or incorrect rollback/revisions.
- R2 cancellation/disconnection before and during recovery has an accurate
  outcome, refreshed views and preserved data on both backends. R3 warnings
  remain visibly rendered and accessible with the editor closed or bean expanded.
- R4 requires Enable confirmation across the pre-authorization reload gap,
  post-authorization reload, expiry and credential-storage failure paths, before
  any transfer. Existing first-connect, reconnect and Disconnect behavior passes.
- R5 stale drafts cannot silently overwrite imported record versions. Ordinary
  no-op saves retain dates, photos, nulls, text and numeric/timestamp precision.
- R6 newly accepted data produces a readable archive; old stored values and
  historical backups retain an explicit, tested recovery/import path with their
  bytes preserved. No silent destructive normalization is permitted.
- R7 a collapsed 1,000-session collection does not construct every session's
  metric subtree. All history remains reachable; counts, ordering, save/import/
  delete refresh and Stage 42 interactions pass. Record comparable measurements.
- The two investigation items have evidence-backed dispositions. Build, relevant
  Safari suites, local production subpath assets and COOP/COEP checks pass.
  Previous-build populated IndexedDB/OPFS upgrade, old-backup import and failed
  upgrade preservation checks pass before claiming storage fixes complete.
- Preserve all record IDs/relationships, field meanings/units, dates/nulls/comments/
  precision, storage identifiers, recoverable copies and deployment origin.
  No implicit reset, fallback to an empty collection or silent backend switch.

### Verification — 2026-10-28

- Reviewed working tree based on `35ab417`, including the existing Stage 42
  edits. Added the review report and this stage only; application/dependency/
  storage/service-worker/deployment changes are not part of this review.
- Project-local Node executable confirmed. `uv run npm run build`, full
  `test:safari`, `test:drive:authorization` and `test:drive` passed in desktop
  Safari 27.2 isolated localhost automation sessions using IndexedDB. Google
  authorization/transport were simulated; 31 Drive adapter checks passed.
- Focused probes reproduced all seven report findings: five ordinary write
  variants rolled back live records but changed records after database reopen;
  a cancelled recovery committed 3 beans/2 sessions with zero view refreshes;
  the bean-delete warning had no rendered geometry; pre-authorization switch
  reload reached a mocked folder-creation POST without Enable; a stale draft
  overwrote an imported bean name; an accepted malformed legacy photo caused
  self-exported archive validation to fail; collapsed histories created 31,163
  DOM descendants for 1,003 sessions (~88 ms desktop trigger-to-observed finish,
  including automation polling, not a physical-device performance benchmark).
- Reproduction instructions and specific regression gates are retained in the
  report. Temporary probe scripts/results remain under ignored `.cache/review-*`;
  a future checkout can implement the tests from the self-contained report.
- `drive-isolation.mjs` passed local production `/CoffeeOS/` startup/assets and
  main/helper isolation checks. Direct dev/preview requests confirmed COOP
  `same-origin` and COEP `require-corp`. Final build and `git diff --check` passed.
- Remediation is not implemented. No new populated previous-build upgrade,
  Firefox/OPFS, physical iPhone/iPad/Home Screen, live Google or deployed-host
  pass is claimed. The two additional investigation items have source evidence
  only. Prior stage results remain historical records; they do not close this gate.

### Remediation follow-up — 2026-10-28

- R1–R7 and both investigation items are implemented in Stage 44. Targeted
  regressions and populated prior-build checks passed during implementation.
  The final worker/COMMIT change passed focused Safari/IndexedDB and Firefox/OPFS
  fault checks; final whole-suite and populated-upgrade reruns remain outstanding.
- The user requested a handover after the current worker-failure item. Continue
  from [the handover](docs/remediation-handover-2026-10-28.md); do not treat the
  original review's historical “not implemented” notes as the current status.

## Stage 44: Implement Review Remediation & Preservation Regressions

- [x] **Status:** Implementation and final acceptance complete; final reruns recorded in Stage 45.

### Goal

Implement Stage 43 findings R1–R7 and investigate its recovery-listing and runtime
worker-failure concerns, preserving existing collections and historical backups.

### Tasks

1. [x] Coordinate every SQL/IndexedDB commit; cover rejected commits, snapshot put/
   abort failures, post-commit warnings, exact revisions and retry/reopen behavior.
2. [x] Make automatic Drive recovery enter an explicit commit phase; keep committed
   results visible and refresh views. Render bean-delete warnings outside editors.
3. [x] Persist pending account-switch confirmation independently of credentials.
4. [x] Reject stale bean/session drafts using record-local original versions inside
   the serialized operation, preserving draft values and precision.
5. [x] Validate new photos consistently; offer explicit historical damaged-photo
   preservation and readable versioned archives retaining original photo bytes.
6. [x] Fetch counts for collapsed beans and page opened histories; defer hidden-view
   refresh and recovery listing. Add lightweight recovery metadata additively.
7. [x] Inject post-startup worker failures; fail pending UI work and quarantine the
   engine with an honest unknown-outcome message, preserving storage for reload.
8. [x] Run build, Safari regressions, authorization/Drive checks, populated prior-build
   IndexedDB and OPFS upgrades, old imports, startup-failure preservation and local
   production subpath/isolation checks. Record device/live-service gaps.

### Acceptance Criteria (Stage 44 Gate)

- Stage 43 R1–R7 acceptance criteria pass with regression evidence; committed
  durability warnings increment revision once and never roll back committed SQL.
- Cancel/Disconnect cannot conceal an automatic local recovery commit; results
  and visible view counts agree. Account-switch confirmation survives reload,
  token expiry/invalidation and unavailable decision storage.
- Changed/deleted edited records reject stale saves without touching imports;
  unrelated changes and ordinary unchanged saves remain valid.
- Healthy collections keep archive format 1. Explicit legacy preservation keeps
  historical damaged photo bytes readable through format 2, with compatibility
  disclosed; startup never tightens validation over saved collections.
- A fresh collapsed 1,000-session collection creates zero history metrics rows;
  all sessions remain reachable in sorted pages of at most 50. Record DOM/time.
- Recovery listing avoids cloning indexed payloads; old immutable recovery keys
  and bytes survive additive metadata indexing. Runtime worker errors release
  pending callers, reject further operations, and preserve reload recovery.
- Build, required Safari and populated previous-build IndexedDB/OPFS checks pass;
  old CSV/Parquet imports and failed upgrades preserve exact data. Keep IDs,
  relationships, meanings/units/dates/nulls/comments/precision, storage identity,
  origin and deployment unchanged. No implicit empty fallback or destructive reset.

### Verification — 2026-10-28

- Implemented R1–R7 and both additional investigations; retained all pre-existing
  Stage 42 edits and the Stage 43 review. Build and `git diff --check` pass.
  No collection schema, dependency, existing storage identity, origin or hosting
  change. Format 2 is an explicit legacy-photo compatibility contract; original
  stored values and old CSV/Parquet remain recoverable without normalization.
- Ordinary-write failure matrices passed 32 IndexedDB and 16 OPFS cases covering
  bean/session add/update/delete, cascading delete and CSV/Parquet imports. SQL
  COMMIT rejection, IDB put/abort/post-commit abort and OPFS post-commit failure
  checks cover exact live/durable data, revisions, retry and reopen behavior.
- Actual Drive recovery views passed 16 IndexedDB / 12 OPFS lifecycle cases for
  Cancel/Disconnect at download/staging/capture/COMMIT/after-COMMIT and applicable
  durability failures. Account-switch checks passed pre-authorization reload,
  post-authorization reload, expiry/invalidation, storage failure and BFCache.
  Unretainable switches preserve the current connection. Drive also replaces an
  equal-hash unreadable old photo archive with readable format 2, retaining old
  files and skipping a repeated upload. All Google traffic was simulated.
- Bean/session original-record checks reject stale edits including microsecond-
  only changes, imported photos/nulls/dates and deleted IDs; unrelated changes
  and ordinary precision-preserving saves pass. Actual UI drafts remain intact;
  committed bean deletion alerts have rendered geometry outside the closed form.
- Populated upgrades from `35ab417` passed in isolated same-profile/origin
  `/CoffeeOS/` Safari/IndexedDB and Firefox/OPFS sessions during implementation.
  Exact records, historical CSV/Parquet, old immutable recovery keys/dates/bytes
  and old-build damaged photos survived build replacement/startup/reload.
  Injected metadata/schema/permission/worker startup failures preserved data and
  exposed recoverable errors. The latest worker/keepalive change still requires
  those full upgrade gates to be rerun before this stage is complete.
- A fresh collapsed 1,000-session upgraded fixture created zero history rows and
  91 descendants, versus the review's 1,003 rows / 31,163 descendants. All sessions
  are reachable in sorted 50-row pages. Trigger-to-observed completion varied
  ~8–112 ms Safari / ~103–104 ms Firefox, including polling; no controlled timing
  or physical-iOS speed claim. Existing pinning, scroll, editor and swipe checks
  passed during implementation. Latest full Safari run hit an intermittent native
  pointer assertion; test input cleanup was added and awaits a full rerun.
- Recovery listing no longer runs at initial mounting. Profiling ~3.2–4.9 MB of
  retained payloads showed zero payload reads after additive metadata indexing;
  original recovery keys/bytes survive. Indexed listing was sometimes slower at
  this small record count (~4–13 ms versus ~3–9 ms value scans); the established
  benefit is avoiding payload cloning and startup work, not a timing guarantee.
- Post-startup real SDK worker-failure injections passed on both backends for a
  pending read, an editor save and COMMIT. Saving UI settles, drafts remain, the
  failed engine rejects further operations and warnings describe unknown commit
  outcome without retry advice. IDB keepalive aborts without publishing candidate
  data or blocking reopen; unknown COMMIT never triggers speculative rollback.
  OPFS preserves all original records whether the interrupted insert committed
  or not. Explicit reopen recovers a readable original collection.
- Latest source passed build and focused runtime checks on both backends.
  Safari/Firefox backup, Drive and authorization suites and earlier full Safari
  smoke passed during this work. Final whole-suite/upgrade/subpath/isolation
  reruns remain open, as detailed in
  [the requested handover](docs/remediation-handover-2026-10-28.md).
- Physical iPhone/iPad/Home Screen/storage lifecycle, Safari OPFS, live Google and
  deployed-host behavior remain unverified. No deployment or real account upload
  performed. Work stopped after the current worker-failure checks at the user's
  request; no final acceptance pass is implied.

### Final acceptance follow-up — 2026-10-28

- Stage 45 completed the outstanding gates against the final worker/COMMIT source:
  full Safari smoke/remediation, populated `35ab417` upgrades on Safari/IndexedDB
  and Firefox/OPFS, historical backups, failed-startup preservation, simulated
  Drive/authorization, diagnostics, build and local production isolation passed.
- Stage 43 task 9 and Stage 44 task 8 are complete. The verification above remains
  the implementation-session record; final measurements, Safari automation
  reliability notes and explicit device/live-service gaps are recorded in Stage 45.

## Stage 45: Complete Remediation Acceptance Verification

- [x] **Status:** Complete; final desktop acceptance gates passed.

### Goal

Complete the outstanding Stage 43–44 acceptance gates against the final worker/
COMMIT implementation, preserving all existing edits, data and historical fixtures.

### Tasks

1. [x] Rerun the full Safari suite and investigate any remaining trusted pointer
   failure without weakening gesture assertions.
2. [x] Rerun populated upgrades from `35ab417` sequentially in isolated Safari/
   IndexedDB and Firefox/OPFS at the same `/CoffeeOS/` origin and profile.
3. [x] Run final backup, Drive, authorization, runtime-worker and production
   subpath/isolation regressions; confirm dev/preview response headers and build.
4. [x] Record results and remaining environment gaps, update Stage 43 task 9 and
   Stage 44 task 8/status only after their gates pass, and refresh the handover.

### Acceptance Criteria (Stage 45 Gate)

- Full Safari gestures/edit/delete/IO checks pass without reduced assertions.
- Both previous-build upgrades preserve exact records, old CSV/Parquet backups,
  immutable recovery copies and damaged-photo compatibility across replacement,
  startup and reload; injected failures retain recoverable original data.
- Final backup/Drive/authorization/runtime regressions, build, diff whitespace
  checks and local production `/CoffeeOS/` assets/COOP/COEP pass.
- Restore the tracked example archive after generated test output. Preserve
  existing storage identifiers, schema, dependencies, origin and user edits.
- Distinguish desktop Safari/IndexedDB and Firefox/OPFS evidence from unverified
  physical iOS/Home Screen, Safari OPFS, live Google and deployed-host behavior.

### Verification — 2026-10-28

- Read the remediation handover and current stages; confirmed project-local Node
  resolves inside `.venv`. Initial `uv run npm run build` passed.
- Full `uv run npm run test:safari` passed twice in isolated desktop Safari 27.2
  after an initial trusted-pointer contact assertion failed on a session row.
  Ten focused bean/session swipe repetitions and the final Safari upgrade also
  passed. Added bounded native-event diagnostics with listener cleanup, retaining
  immediate contact, exact pre-release movement, capture and data assertions.
  The intermittent failure's cause remains unconfirmed; diagnostics are retained
  for recurrence. No production gesture behavior changed in this continuation.
- `TEST_PREVIOUS_REF=35ab417 uv run npm run test:upgrade` and
  `TEST_PREVIOUS_REF=35ab417 uv run npm run test:upgrade:firefox` passed sequentially.
  Each replaces the previous build at the same isolated `/CoffeeOS/` origin/profile.
  Exact IDs/relationships/fields/precision/nulls/dates/comments/photos, historical
  CSV/Parquet, damaged-photo opt-in imports/format 2, immutable recovery keys/bytes,
  reload and injected failed-startup preservation passed. No empty fallback was
  presented on failure. Safari used IndexedDB; Firefox used OPFS.
- Final `test:backups`, `test:drive`, `test:drive:authorization` and
  `test:drive:diagnostics` passed on both browsers/backends. Archive validation,
  rollback, recovery UI, legacy-photo Drive replacement, account-switch retention,
  sanitized diagnostics and unchanged data/revisions passed; 31 simulated Drive
  adapter checks passed per browser. Google authorization/transport were simulated.
- Firefox `TEST_FIREFOX=1 uv run npm run test:review` passed; both populated upgrades
  also ran the final remediation and worker checks. Reconfirmed 32 IndexedDB / 16
  OPFS commit-failure cases and 16 IndexedDB / 12 OPFS actual recovery-view cases.
  Pending SDK requests/save UI settle, failed engines quarantine, unknown COMMIT
  never triggers speculative rollback, and explicit reopen retains original data.
- The final upgraded 1,000-session fixtures produced zero collapsed history rows
  and 91 descendants on both backends; all ordered pages remained reachable.
  Observed trigger-to-finish times were ~111 ms Safari / ~103 ms Firefox, including
  polling. Indexed recovery listing read zero payloads versus ~4.86 MB Safari /
  ~3.21 MB Firefox value scans. These are fixture observations, not controlled
  timing or physical-device performance claims.
- `uv run node tests/drive-isolation.mjs` passed production `/CoffeeOS/` startup,
  relative assets, previous service-worker update, isolated main window and the
  helper-only header exception/BroadcastChannel without requesting Google.
  Direct dev/preview requests returned COOP `same-origin` and COEP `require-corp`;
  preview helper headers also passed. `uv run npm run build` and `git diff --check`
  passed against the final source.
- Restored `docs/fixtures/example-v1.coffeeos` byte-for-byte after backup tests.
  Existing uncommitted work is preserved. This continuation changes only test
  diagnostics and documentation; no collection schema, storage identity,
  dependencies, origin, hosting or production application code changed.
- Test dev/preview servers, Safari WebDriver and isolated Firefox were stopped.
  Raw run logs remain under ignored `.cache/stage45-*.log`. No normal browser
  profile or user collection was used; no commit, deployment or real Google upload.
- Physical iPhone/iPad touch/viewport, Home Screen installation/storage lifecycle,
  Safari OPFS, live Google authorization/transport and deployed-host response
  headers/behavior remain unverified. Desktop acceptance does not certify these.

## Stage 46: Independently Review Remediation & Diagnose Pointer Failures

- [x] **Status:** Review complete; two P2 findings remain for remediation.

### Goal

Audit the Stage 43 findings against the final implementation and tests, and
identify the event boundary behind the handover's intermittent Safari pointer
failure without disturbing the existing uncommitted implementation.

### Tasks

1. [x] Compare R1–R7 and both investigations with source and regression evidence.
2. [x] Rerun build and targeted isolated Safari checks; probe uncovered boundaries.
3. [x] Reproduce native pointer failure with event traces and distinguish
   automation delivery from application gesture handling.
4. [x] Record findings, reproducible evidence and remaining environment gaps in
   a follow-up review; preserve earlier acceptance records.

### Acceptance Criteria (Stage 46 Gate)

- Every original finding has an explicit evidence-backed disposition.
- New defects have concrete reproduction steps and source locations; pointer
  conclusions distinguish observed facts from unconfirmed underlying causes.
- Build and selected regression results are recorded accurately, including
  failures. No passing rerun is used to erase a reproduced intermittent failure.
- Preserve application code, storage identities, schema, dependencies, historical
  fixtures and all pre-existing user edits. Review completion does not imply
  newly reported defects are fixed or physical iOS behavior is verified.

### Verification — 2026-10-28

- Confirmed Node resolves inside this project's `.venv`. Build and fresh full
  desktop Safari 27.2 smoke/remediation checks passed on IndexedDB, including the
  32-case commit matrix, stale drafts, legacy-photo preservation, lazy histories
  and post-startup worker failures. Audited existing previous-build upgrade logs
  and their test sources; no new upgrade or Firefox pass is claimed.
- Reproduced the intermittent trusted-contact assertion in a repeated isolated
  Safari run. At failure the document-level trusted-event trace was empty after
  successful WebDriver move/down responses, with a clean row, expected hit target
  and empty selection. Forty cycles with an extra state observation and ten with
  the original first-state-read timing subsequently passed. Missing versus delayed
  delivery and the underlying Safari/WebDriver cause remain unconfirmed; repeated
  passes do not close that automation issue.
- Independently reproduced a real shared gesture-handler defect with trusted
  Safari mouse input: press just inside a session row, release outside before
  capture, then swipe again. Release leaves the row pressed; the next press only
  clears stale state and its 60px drag leaves offset zero/no revealed action.
  This is distinct from the empty-event-trace failure. Physical touch is unverified.
- Reproduced the remaining R6-related compatibility gap: legacy CSV imports accept
  a tab-only bean name or ID, then `saveBackup()` rejects the entire collection.
  JPEG-specific preservation is fixed, but broader accepted-input/export parity
  is not. No data loss occurred in these isolated probes.
- Fresh `test:drive:authorization` and the 16-case actual recovery-view matrix
  (`TEST_REVIEW_ONLY=recovery uv run npm run test:review`) passed with mocked
  Google traffic. Local production `drive-isolation.mjs`, `/CoffeeOS/` assets,
  service-worker update and main/helper isolation passed. Direct dev/preview
  responses confirmed COOP `same-origin` and COEP `require-corp`; final build
  and `git diff --check` passed.
- Added [the independent follow-up review](docs/remediation-followup-review-2026-10-28.md)
  with all original dispositions, two P2 findings, reproduction steps and fix
  gates. Updated review/handover links without rewriting historical acceptance.
  Application/test code, schema, storage identities, dependencies, fixtures and
  origin are unchanged; only review documentation was edited. Raw logs/probes
  remain under ignored `.cache/stage46-*`.
- Physical iPhone/iPad/Home Screen/storage lifecycle, Safari OPFS, live Google
  and deployed-host behavior remain unverified. No deployment, commit, real
  account upload or normal browser collection was used.


## Stage 47: Preserve Legacy Text Backups & Complete Pointer Cleanup

- [x] **Status:** Complete; fixes and desktop acceptance passed.

### Goal

Fix Stage 46 F1/F2 while preserving existing records, historical backups, storage
identities and the current gesture behavior for scrolling, selection and zoom.

### Tasks

1. [x] Align default legacy text validation; add explicit historical text
   preservation and a versioned archive contract for exact existing values.
2. [x] Propagate compatibility through local/recovery/Drive backups and previews.
3. [x] Clean up gestures on outside release and window interruption; distinguish
   native input delivery from synchronous handler feedback in Safari tests.
4. [x] Run targeted regressions, full Safari checks, populated previous-build
   upgrades on IndexedDB/OPFS, historical imports, failed-startup preservation,
   build and production subpath/isolation checks; document remaining gaps.

### Acceptance Criteria (Stage 47 Gate)

- Default imports reject whitespace-only required text consistently. Explicit
  historical import and existing storage preserve original IDs, links, text,
  photos, dates, nulls and precision; their exports/recoveries restore exactly.
- Healthy archives retain format 1 and photo-only compatibility retains format 2.
  New text compatibility is versioned, disclosed, and used by all restore paths.
  Equal-hash unreadable old Drive archives receive a readable preserving copy.
- Outside release/cancellation, blur/pagehide and hidden documents clear pending
  gestures. The next swipe works; temporary listeners are removed on every exit.
  Exact movement, capture, selection, vertical scrolling and multitouch still pass.
- Native Safari tests identify absent events separately and assert pressed state
  at event dispatch, without retrying gestures or waiting for application feedback.
- Populated prior-build upgrades and failure recovery preserve exact data on
  Safari/IndexedDB and Firefox/OPFS. Build and local production checks pass;
  physical iOS, Safari OPFS, live Google and deployed-host gaps remain explicit.

### Verification — 2026-10-28

- Read the follow-up review and current implementation. Existing uncommitted work
  is preserved. No schema, dependency, database/snapshot/lock identity or origin
  change was made. Existing records and immutable recovery payloads are not rewritten.
- Default legacy imports now share required-text validation with archives. An
  explicit text-preservation checkbox retains historical whitespace-only names,
  IDs and foreign keys. Readable format 3 archives use the explicit
  `legacy-whitespace-v1` text and `legacy-opaque-v1` photo contracts, while healthy
  and photo-only exports keep formats 1 and 2. Local/recovery/Drive exports,
  merge/replace/empty recovery and diagnostics propagate the compatibility flags.
- Pending gestures now have temporary outside-release/cancel, second-contact,
  window-blur/pagehide and visibility listeners, removed by an AbortController on
  every finish. Element focus transfer is distinguished from actual window blur.
  Existing pointer capture, scrolling, selection and pinch behavior is retained.
- Native tests now explicitly activate the automation window and sample pressed
  state synchronously during pointerdown bubbling. Missing native delivery fails
  separately; tests never retry gestures or poll for feedback. An initial trace
  confirmed missing input with `document.hasFocus() === false`; after activation,
  three focused repetitions, full Safari and the production upgrade passed,
  including off-row release followed by a 60px swipe. This fixes the test's focus
  precondition, not a claimed Safari engine defect or physical-iOS certification.
- Full Safari 27.2 smoke/remediation passed, including the new actual legacy-import
  opt-in/export/preview UI, four exact text compatibility cases, 32 IndexedDB commit
  fault cases, stale drafts, recovery indexing and runtime worker failures. The
  larger populated run initially exceeded one batched command's 120-second test
  deadline; splitting the unchanged matrix into one fault case per command passed.
  An early regression also caught element blur being mistaken for window blur;
  the final handler filters the event target, and all native checks then passed.
- Populated upgrades from `35ab417` passed sequentially on Safari/IndexedDB and
  headless Firefox/OPFS at the same isolated `/CoffeeOS/` origin/profile. The old
  build created tab/newline fields, linked sessions, damaged photos and immutable
  recoveries via its original APIs. Exact fields/IDs/links/precision, historical
  CSV/Parquet opt-ins, format 3 roundtrip, build replacement and reload passed.
  Whitespace records remained present through injected worker/schema/metadata/
  storage/permission failures; original durable data survived and no empty
  replacement collection was presented. Both upgrades also ran the new text
  cases, gesture checks, commit matrices (32 IDB / 16 OPFS), actual recovery-view
  lifecycle cases (16 IDB / 12 OPFS), and runtime COMMIT-worker checks.
- Mocked Drive checks passed on both backends: equal-hash unreadable format 1
  archives receive new readable format 2/3 copies, old files remain, repeat sync
  skips upload and empty recovery preserves exact data. Final Safari backup,
  authorization and diagnostics suites passed. Final Firefox backup and diagnostic
  suites also passed, including exact round trips and unchanged revisions/recoveries.
- Local production `drive-isolation.mjs` passed `/CoffeeOS/` assets/startup,
  previous service-worker update and main/helper isolation. Direct dev and preview
  requests returned HTTP 200, COOP `same-origin`, COEP `require-corp`. Build and
  `git diff --check` passed. Raw logs are in ignored `.cache/stage47-*`.
- Physical iPhone/iPad touch/viewport, Home Screen/storage lifecycle, Safari OPFS,
  live Google and deployed-host behavior remain unverified. No normal browser
  profile, real collection, real Google upload, deployment or commit was used.

- Restored the tracked example archive byte-for-byte after backup tests. Final
  build and diff whitespace checks passed. Stopped the local dev/preview servers,
  Safari WebDriver and the isolated headless Firefox process. Existing user edits
  remain uncommitted; no outstanding local acceptance gate remains for this stage.

## Stage 48: Keep Horizontal Swipes Stable Through Vertical Drift

- [x] **Status:** Complete; focused desktop acceptance passed, with the broader
  suite limitation and physical-device gaps recorded below.

### Goal

Keep bean/session action swipes under horizontal control until release so incidental
vertical finger movement cannot reset the row, while retaining ordinary scrolling
and pinch zoom.

### Tasks

1. [x] Share direction detection between pointer movement and a non-passive touch
   movement listener; prevent native scrolling only for a horizontal gesture.
2. [x] Extend gesture checks for touch/pointer event ordering, vertical drift in
   both directions, vertical starts, multitouch, release and cancellation cleanup.
3. [x] Run build, Safari browser acceptance and production subpath/header checks;
   record results and physical-device limitations.

### Acceptance Criteria (Stage 48 Gate)

- Horizontal bean left/right and session left swipes continue tracking horizontal
  displacement through vertical drift, and settle to the intended action.
- Horizontal touch movement prevents the native scrolling default even when
  touchmove precedes pointermove; vertical starts, undecided movement and pinch
  zoom retain their native behavior. Release/cancellation removes the scroll veto.
- Existing taps, menus, selection, pointer capture and interruption handling pass.
  Exact records and exported CSV bytes remain unchanged by gesture checks.
- Build, desktop Safari startup/navigation/writes/reload and local production
  `/CoffeeOS/` assets/isolation checks pass. Physical iOS touch and Home Screen
  behavior are explicitly distinguished from desktop/synthetic checks.
- Storage, schemas, formats, dependencies, startup, service workers, deployment
  configuration, storage identities and origin remain unchanged.

### Verification — 2026-10-28

- Confirmed Node resolves inside the existing project `.venv`. Changes are limited
  to the shared gesture helper, its existing browser checks and this stage record.
- `uv run npm run build`, syntax checks for the gesture tests and
  `git diff --check` passed. Dev and preview returned HTTP 200 with COOP
  `same-origin` and COEP `require-corp`.
- Focused Safari 27.2 checks passed against the final source in a fresh isolated
  automation session. Synthetic touch events verify native-scroll cancellation
  for both event orders, bean left/right and session left movement through large
  positive/negative vertical drift, vertical starts, undecided movement, pinch
  handoff, non-cancelable events and release/cancellation cleanup. Trusted Safari
  mouse drags also preserve capture and exact horizontal offset through vertical
  movement. Existing menus, taps, keyboard, selection and interruption checks pass;
  every record and exported CSV byte is identical before and after the gestures.
- `uv run npm run test:safari` passed startup, navigation, narrow layout,
  bean/session writes and reload persistence, the gesture checks, lock/backend
  checks and save-failure cases. It then stopped in the existing empty-database
  backup fixture (`tests/io-checks.mjs:149`) with “Your saved coffee database needs
  OPFS and cross-origin isolation.” This is outside the changed gesture code;
  the fixture failure was not remediated here, the later remediation checks did
  not run, and no full-suite pass is claimed. Raw output is retained in ignored
  `.cache/stage48-safari.log`; final focused gesture output is in
  `.cache/stage48-swipe.log`.
- `uv run node tests/drive-isolation.mjs` passed local production `/CoffeeOS/`
  startup/relative assets, previous isolation-worker update, helper communication
  and preview main/helper headers. Output is in `.cache/stage48-production.log`.
- No storage, format, dependency, startup, service-worker or deployment source
  changed; populated previous-build upgrade matrices were not rerun for this
  gesture-only update. No deployment, real Google requests or normal user browser
  collection was used.
- Physical iPhone/iPad native touch scrolling/zoom, Home Screen behavior and
  deployed-host behavior remain unverified; desktop mouse and synthetic touch
  checks do not certify those environments.
- Stopped the local dev/preview servers and Safari WebDriver after verification.
  Changes remain uncommitted.

## Stage 49: Hand Off the Safari Backup-Fixture Investigation

- [x] **Status:** Complete; documentation handoff prepared. The fixture failure
  remains unresolved.

### Goal

Give the next worker a concise, actionable record of the Stage 48 suite failure
without changing application behavior or historical verification claims.

### Tasks

1. [x] Add the failure location, error, available log and confirmed test results
   to the existing remediation handover.
2. [x] Distinguish the suspected fixture cause from confirmed facts; describe
   investigation, data-preservation requirements and rerun acceptance.
3. [x] Verify documentation changes and run the required build.

### Acceptance Criteria (Stage 49 Gate)

- The handover identifies the failing test, preserves uncertainty about its cause
  and gives concrete investigation and verification steps.
- The next worker is instructed to retain saved-data guards and existing swipe
  fixes, use isolated Safari and record any fix in a new stage.
- Documentation-only changes preserve earlier stages and application/storage code;
  build and diff whitespace checks pass.

### Verification — 2026-10-28

- Reviewed Stage 48, its saved failure log and the backup fixture source. Added a
  short handoff at the top of `docs/remediation-handover-2026-10-28.md`.
- `uv run npm run build` and `git diff --check` passed. No browser tests were rerun; the
  fixture cause, full-suite acceptance and physical iOS remain unverified.

## Stage 50: Investigate the Reported Safari Restore-Fixture Failure

- [x] **Status:** Investigation complete; both Safari runs passed. The historical
  failure's cause remains unresolved and no fixture fix is claimed.

### Goal

Determine what the Stage 48 fixture error establishes and whether a safe fix has
been identified, preserving the saved-data guard and earlier verification records.

### Tasks

1. [x] Read the handover, original failure log, fixture lifecycle and startup guard.
2. [x] Trace all four restore cases and cleanup in an isolated Safari session.
3. [x] Run the unchanged Safari suite, build and diff checks; record the outcome
   and distinguish confirmed findings from unresolved hypotheses.

### Acceptance Criteria (Stage 50 Gate)

- Identify the conditions that produce the reported error and distinguish test
  startup from cleanup where new evidence permits.
- Exercise the fixture with diagnostics and without instrumentation in isolated
  desktop Safari; retain logs and report failures honestly.
- Do not claim a root cause or fix from passing reruns. Preserve production
  guards, existing swipe behavior, storage identities and all user data.
- Record build/whitespace results and remaining environment gaps. This is an
  investigation gate, not a claim that the historical failure is resolved.

### Verification — 2026-10-28

- The historical stack identifies the entire browser-side evaluation at
  `tests/io-checks.mjs:149`; it does not identify the loop iteration or distinguish
  its initialization from the `finally` block's reopen. A cleanup exception can
  also replace an earlier exception under the current fixture structure.
- `src/db.ts` throws the reported error only when OPFS metadata or existing OPFS
  files indicate saved data, but the engine has not opened OPFS. The fixture
  intends to provide fresh IndexedDB metadata, report missing OPFS files and
  disable isolation. With those overrides working, loop startup should not meet
  the guard's saved-data condition. The original failure's source remains unknown.
- A temporary instrumented copy of the complete Safari suite passed on Safari
  27.2. Its trace confirms four distinct temporary IndexedDB databases, all four
  mocked directory calls, isolation disabled for each case, and successful cleanup
  reopening. Exact restored records and the original automation collection passed
  the existing assertions; subsequent remediation/history/worker checks also passed.
- Probe source and output are retained only under ignored `.cache/probe-io.mjs`,
  `.cache/probe-safari.mjs` and `.cache/fixture-investigation.log`. No application
  or tracked test code was edited. Node resolves inside the existing `.venv`.
- The unchanged `uv run npm run test:safari` also passed in a separate isolated
  Safari 27.2 session, including the reported fixture and all subsequent
  remediation/history/worker checks. Its log is
  `.cache/fixture-investigation-unmodified.log`. These two passes do not establish
  why Stage 48 failed or prove it cannot recur. A future reproduction should
  retain per-case initialization and cleanup errors separately before changing
  fixture behavior; bypassing the production guard is not an appropriate fix.
- `uv run npm run build` and `git diff --check` passed. Stopped the investigation's
  Vite and Safari WebDriver processes; no deployment, commit, real account or
  normal browser collection was used. Existing documentation edits are preserved.
- Physical iOS/Home Screen, Safari OPFS, Firefox, live Google, deployed-host
  behavior and populated previous-build upgrades were not tested in this
  investigation. There is no production storage/startup/dependency/deployment
  change requiring a new upgrade gate.

## Stage 51: Preserve Safari Restore-Fixture Failure Diagnostics

- [x] **Status:** Complete; diagnostics and desktop acceptance passed. The
  historical Stage 48 failure remains unexplained.

### Goal

Make the next restore-fixture failure identify its case and lifecycle phase while
retaining original and cleanup errors separately, following Stage 50's findings.

### Tasks

1. [x] Preserve Stage 50's evidence and unresolved root-cause finding; add tracked
   diagnostics to the existing isolated CSV/Parquet restore fixture.
2. [x] Attempt every override restoration even after cleanup failure; retain all
   errors and avoid reopening with incomplete restoration or a failed close.
3. [x] Verify injected body/cleanup failures, run the full isolated Safari suite,
   build and local production subpath/header checks, and record results.

### Acceptance Criteria (Stage 51 Gate)

- Failure output identifies format/layout and lifecycle phase, isolation state,
  mocked IndexedDB names, OPFS inspection calls and observed storage modes.
- Body and cleanup exceptions retain separate messages/stacks. Failed close does
  not prevent override restoration; incomplete cleanup prevents unsafe reopening.
- All four restore cases retain exact record, empty-import and original-collection
  assertions. The full desktop Safari suite, build and whitespace checks pass.
- Local production `/CoffeeOS/` assets and isolation headers pass. Application
  behavior, saved-data guards, storage identities, formats and dependencies remain
  unchanged; the historical failure is not claimed fixed without reproduction.

### Verification — 2026-10-28

- Confirmed the existing Stage 50 logs contain instrumented and unchanged Safari
  passes. The historical Stage 48 stack cannot distinguish startup from cleanup.
- Added phase traces to `tests/io-checks.mjs` covering format/layout, export,
  close, overrides, initialization, imports, record reads and cleanup. Errors
  contain the trace plus separate messages/stacks for the body and cleanup. Every
  override restoration is attempted after a close failure; failed close or
  restoration skips test-store deletion and reopening rather than proceeding
  with incomplete cleanup. Existing exact-record assertions are unchanged.
- Seven injected scenarios executing the actual fixture body passed in a local
  Node VM with mocked database/browser services: success with own and inherited
  descriptors, initialization failure, reopen failure, simultaneous initialization
  and reopen failures, close failure, and override-restoration failure. Checks
  cover separate errors/stacks, trace context, restored descriptors, unchanged
  original records and skipped reopening. This is fault-path verification with
  mocks, not a reproduction of the historical Safari error. Source/output remain
  in ignored `.cache/stage51-fixture-faults.mjs` and its `.log` file.
- `uv run npm run test:safari` passed in an isolated desktop Safari 27.2 session
  on IndexedDB, including all four empty restore cases, exact original automation
  records, startup/navigation/writes/reload, swipe checks and all subsequent
  remediation checks. Those include 32 commit fault cases, legacy compatibility,
  stale drafts, recovery indexing, 1,000-session pagination and runtime-worker
  failure/reopen. Log: `.cache/stage51-safari.log`. The original OPFS/isolation
  error did not recur; no root cause or application fix is claimed.
- `uv run node tests/drive-isolation.mjs` passed production `/CoffeeOS/` relative
  assets/startup, previous service-worker update, isolated main/helper behavior,
  BroadcastChannel communication and preview headers. Direct dev/preview requests
  returned HTTP 200, COOP `same-origin` and COEP `require-corp`. Production log:
  `.cache/stage51-production.log`.
- Build, fixture syntax and `git diff --check` passed using the existing local
  `.venv`. Changes are limited to test diagnostics and documentation; production
  code, saved-data guards, schemas, formats, dependencies, storage identities and
  origin are unchanged. Populated previous-build upgrade matrices were not rerun
  for this test-only change. No deployment, commit, real account or normal browser
  collection was used.
- Physical iOS touch/Home Screen/storage lifecycle, Safari OPFS, Firefox, live
  Google and deployed-host behavior remain unverified in this follow-up. Stopped
  the local Vite/preview servers and Safari WebDriver after verification; changes
  remain uncommitted.

## Stage 52: Launch and Brew Offline

- [x] **Status:** Complete locally; offline launches and populated upgrades passed
  on Safari/IndexedDB and Firefox/OPFS. Physical-device/deployed checks remain.

### Goal

After one successful online preparation, reopen CoffeeOS without a network
connection and use the same saved collection to log brews and manage backups.

### Tasks

1. [x] Generate a complete production asset manifest, including DuckDB workers,
   Wasm and Parquet support; cache and verify one coherent build per installation.
2. [x] Preserve isolation and the Drive helper exception, expose offline readiness
   in IO, and avoid automatic update reloads while editors or writes are open.
3. [x] Verify offline cold launches, writes/reloads, backup use, failed/partial
   updates and populated previous-build upgrades on IndexedDB and OPFS.
4. [x] Run Safari regression, production subpath/header checks and build; record
   results and physical-device/deployed-host limitations and update user guidance.

### Acceptance Criteria (Stage 52 Gate)

- After IO reports readiness, closing/navigating away and reopening `/CoffeeOS/`
  with all origin requests unavailable starts the complete app with isolation.
  Beans, linked sessions, exact fields and subsequent offline writes survive reload.
- Production output caches its own HTML, JS/CSS, icons, privacy content, DuckDB
  workers, Wasm and Parquet extension assets. Only same-origin, scoped static
  resources are cached; no Google/API/token/backup or user database payloads enter
  the shell cache. Development keeps its existing network behavior.
- Downloads are checked against the build's hashes. Interrupted, missing, corrupt
  or quota-failed preparation cannot activate a partial replacement. The prior
  complete shell and saved data remain available; errors are recoverable.
- Updates wait for existing app windows to close. First-install isolation reload
  happens before database opening/editing. Cache cleanup touches only this scope's
  obsolete static shell caches, retains the preceding build and preserves records.
- Previous-build fixtures on both storage backends survive replacement, startup
  and reload at the same isolated profile/origin. Old CSV/Parquet remain readable;
  failed upgrades retain original records without presenting an empty collection.
- Safari workflows, `/CoffeeOS/` assets, main/helper isolation, build and whitespace
  checks pass. Physical iPhone/iPad airplane-mode, Home Screen, native Files/Share,
  storage eviction and deployed-host behavior are reported separately.

### Verification — 2026-10-28

- Production builds generate a SHA-256 manifest of the final HTML, scripts,
  styles, icons, privacy/helper content and both DuckDB runtime/Parquet bundles.
  Sequential installation verifies each response before publishing a completion
  marker. The production shell contains 23 files, approximately 85.5 MB before
  transport compression; this is not a physical iPhone capacity measurement.
- Cache-first reads use the active build's scoped static cache. Missing entries
  can be repaired only with matching bytes; mismatched newer HTML is rejected.
  Failed candidates remove only their own incomplete shell. Activation retains
  the previous complete shell, prunes obsolete caches for this scope and leaves
  unrelated caches and every database/snapshot untouched.
- Updates wait for all controlled windows to close. IO reports preparation,
  readiness, failure and waiting updates. First-install isolation reload precedes
  storage opening/editing and uses the existing bounded reload marker. The
  helper's isolation exception is retained; an older helper awaiting an update
  tells the user to close/reopen and reconnect rather than waiting silently.
- `test:offline` passed sequentially in isolated Safari 27.2/IndexedDB and
  headless Firefox/OPFS against pre-offline build `6ec3ef8` at the same profile,
  origin and `/CoffeeOS/` path. Candidate hosting supplied no isolation headers.
  All origin requests were then disconnected for actual window close/reopen,
  an actual brew-form save, reload, local backup preparation/validation, privacy
  and helper navigation. Initial headerless installation on a separate confirmed
  first-use localhost origin also passed, including backend selection.
- Upgrade comparisons include exact records and logical Parquet fingerprints
  covering full microseconds, binary64 values, null/empty distinctions, comments,
  photos, IDs and relationships. Historical CSV/Parquet imports and immutable
  recovery keys/dates/content hashes passed. Injected startup metadata failures
  reported a recoverable error without an empty collection; retry retained every
  original and newly written offline record.
- Missing, corrupt and interrupted candidate downloads, injected quota failure,
  mismatched-build repair, retained drafts, waiting activation and scoped cleanup
  passed. Quota failure is injected in a real worker, not actual disk exhaustion.
  Offline readiness was asserted after each offline cold reopen. Logs:
  `.cache/stage52-offline-safari.log` and `.cache/stage52-offline-firefox.log`.
- Full `test:safari` passed startup/navigation, mobile layouts, writes/reload,
  gestures, legacy IO, commit matrices, stale drafts, recovery indexing,
  1,000-session pagination and runtime-worker failure/reopen. Earlier failed
  settling checks were traced to a hidden, unfocused automation document with
  its CSS animation at time zero. The existing visible-window precondition now
  precedes synthetic animation checks as well as trusted input; all original
  assertions remain. No production gesture code changed. Diagnostic source/log
  are retained in ignored `.cache/stage52-*diagnostic*` files; final regression
  output is `.cache/stage52-safari.log`.
- The additional `35ab417` populated Firefox/OPFS upgrade matrix passed all
  startup/schema/storage/worker faults, historical compatibility, writes/deletes,
  photo/archive/Drive recovery, commit and runtime-worker cases. Its network-fault
  fixture uses the isolation-only worker template, updated before candidate
  opening; actual generated-worker lifecycle is covered by `test:offline` above.
  Log: `.cache/stage52-upgrade-firefox.log`.
- `drive-isolation.mjs` passed production `/CoffeeOS/` assets/startup, previous
  worker replacement, helper BroadcastChannel and preview main/helper policy.
  Direct dev/preview main requests returned HTTP 200, COOP `same-origin`, COEP
  `require-corp`; helper preview returned `same-origin-allow-popups`/`unsafe-none`.
  Simulated helper authorization checks and VM execution of the actual client
  reload guards passed one-attempt, denied-storage, unavailable-isolation and
  marker-cleanup cases. Logs: `.cache/stage52-production.log` and
  `.cache/stage52-reload-guards.log`; no real Google requests were made.
- Storage names, ownership lock, snapshots, schemas, backup formats, dependencies
  and deployment origin are unchanged. Physical iPhone/iPad airplane mode,
  Home Screen installation/lifecycle, native Files/Share, actual storage eviction
  or disk exhaustion, Safari OPFS, older Safari, live Google and deployed-host
  behavior remain unverified. No deployment or normal browser collection was used.

### Verification — 2026-10-29 (completion)

- Rechecked the committed implementation and retained desktop test evidence.
  Pinned the offline suite's default baseline to `6ec3ef8`; it no longer moves
  when `HEAD` advances. Existing toolchain and dependency lock are unchanged.
- `TEST_PREVIOUS_REF=35ab417 uv run npm run test:upgrade` passed in a fresh
  isolated Safari 27.2/IndexedDB session, including worker load/decode/timeout,
  schema/metadata/snapshot failures, all gesture/editor/photo/archive checks,
  historical text/photo preservation, 32 commit fault cases, recovery-view
  lifecycle and runtime-worker failure/reopen. Exact original records and durable
  storage survive failure and reload. Log: `.cache/stage52-upgrade-safari.log`.
  The earlier session-ended run is retained separately in
  `.cache/stage52-upgrade-safari-interrupted.log`; it was not a pass.
- Final `uv run npm run build`, syntax checks and `git diff --check` passed.
  Updated the handover and user guidance. No local acceptance gate remains;
  physical-device, live-service and deployed-host limits above remain explicit.
- Stopped the completion run's Safari WebDriver; no local dev/preview/browser
  automation endpoints remain listening. Completion notes and baseline pin remain
  uncommitted; the existing offline WIP commit is preserved.

## Stage 53: Automatically Compress Bean Photos to 100 kB

- [x] **Status:** Complete locally; Safari/IndexedDB and Firefox/OPFS checks
  passed. Physical-device and deployed-host checks remain unverified.

### Goal

Let users take or select a photo and automatically prepare a JPEG of at most
100,000 bytes without requiring the source photo to meet an upload size limit.

### Tasks

1. [x] Measure exact JPEG byte length, search JPEG quality and reduce dimensions
   as needed; only accept a verified result at or below 100 kB.
2. [x] Remove the source-file size rejection, retain aspect ratio and white
   transparency handling, and show the actual compressed size in decimal kB.
3. [x] Check detailed, small, portrait, panoramic, transparent and large source
   photos in Safari; verify save/reload and historical photo compatibility.
4. [x] Run build and local production subpath/header checks; record results and
   any unverified environments or upgrade paths.

### Acceptance Criteria (Stage 53 Gate)

- New selections always produce a valid JPEG of at most 100,000 decoded bytes,
  or show a recoverable processing error. Input size is not compared with the
  output limit or rejected solely for exceeding the former 30 MB source cap.
- Detailed images exercise dimension reduction; moderate images retain their
  dimensions through quality adjustment. Small images are not enlarged,
  transparency becomes white, and portrait/panoramic proportions survive.
- Form preparation prevents saving an unfinished photo; preview, actual size,
  save/reset/remove/error and reload behavior pass. Existing photos and historical
  CSV/Parquet backups remain readable without recompression or tighter validation.
- Build, desktop Safari checks, production `/CoffeeOS/` assets/isolation headers
  and whitespace checks pass. Existing records, storage identities, schemas,
  backup formats, dependencies and origin remain unchanged.

### Verification — 2026-10-29

- Build, test syntax and whitespace checks passed with the existing local
  `.venv`. No dependency, storage identity, schema, backup format or origin
  changed. Only newly selected photos are compressed; saved/imported photo
  validation retains its historical limits and existing photos are not rewritten.
- Focused isolated desktop Safari and headless Firefox checks passed all six
  compression fixtures, form preparation/save/reset/remove/error, expanded
  preview, reload and combined/separate CSV/Parquet round trips. Independent
  decoded-byte measurements confirmed every result at or below 100,000 bytes.
  Detailed 2400×1800 PNG sources (~15 MB) produced 99,736-byte Safari and
  99,785-byte Firefox JPEGs. Browser-adapted moderate-detail fixtures produced
  99,350/99,231-byte JPEGs while retaining dimensions through quality adjustment.
  Small transparent images retained dimensions and rendered opaque white;
  portrait/panoramic proportions survived. Synthetic 32×24 PNGs padded beyond
  30 MB processed successfully; this verifies source byte-size acceptance, not
  physical iOS decoding capacity for very large pixel dimensions. Logs:
  `.cache/stage53-photo-safari.log`, `.cache/stage53-photo-firefox.log`.
- Additional checks of the actual compressor with a mocked encoder passed exact
  99,998/99,999/100,000-byte outputs and base64 padding, 100,001-byte rejection
  followed by quality adjustment, quality-ignoring encoders, >2 MB intermediate
  data URLs, bounded failure at one pixel, malformed JPEG/MIME fallback, decode
  failure and source-URL cleanup. These are boundary/fault checks with mocks,
  not additional browser capacity measurements. Source and output are retained
  in ignored `.cache/stage53-photo-boundaries.mjs` and its `.log` file.
- The upgrade fixture requires a historical permissive writer to seed damaged
  photos/whitespace fields; a `HEAD` baseline rejected that seeding as designed.
  Used the previously verified `35ab417` baseline instead. An initial Safari
  run found the test's fixed quality-only source also needed resizing in Safari;
  the fixture now independently finds a source between that browser's quality
  thresholds. The compressor already kept its output below the limit. Focused
  Safari and Firefox reruns passed.
- Populated `35ab417` → candidate production `/CoffeeOS/` upgrade matrices
  passed in isolated Safari/IndexedDB and Firefox/OPFS at the same profile and
  origin. Exact records, relationships, nulls/dates/comments/numeric precision,
  historical damaged-photo/text bytes, old CSV/Parquet imports and immutable
  recoveries survived replacement/startup/reload. Injected worker, schema,
  metadata, permission and snapshot failures retained durable bytes and
  recoverable original collections. All new compression fixtures also passed in
  the production build. Logs: `.cache/stage53-upgrade-safari-final.log` and
  `.cache/stage53-upgrade-firefox.log`. The matrix uses its isolation-only worker
  fixture for network faults; the generated offline-worker lifecycle was not
  rerun because its implementation and asset packaging are unchanged.
- Full `uv run npm run test:safari` passed startup/navigation, phone layouts,
  database writes/reload, gestures, old backup fidelity, empty-database restores,
  legacy compatibility, commit fault cases, stale drafts, history pagination and
  runtime-worker failure/reopen. Production `drive-isolation.mjs` passed relative
  `/CoffeeOS/` assets/startup, prior isolation-worker replacement, helper
  BroadcastChannel and main/helper isolation policy. Direct dev and production
  preview requests returned HTTP 200, COOP `same-origin`, COEP `require-corp`.
  Logs: `.cache/stage53-safari.log`, `.cache/stage53-production.log` and
  `.cache/stage53-headers.log`. Final build, test syntax and whitespace checks
  passed; no local acceptance gate remains.
- Physical iPhone/iPad camera/library, Home Screen, memory/storage lifecycle,
  older Safari and deployed-host behavior remain unverified. No deployment or
  normal browser collection was used.

## Stage 54: WebP Photos and One-Time JPEG Conversion

- [x] **Status:** Complete locally; populated Safari and Firefox upgrades, offline
  production checks and the build passed. Physical-device/deployed-host checks
  remain unverified.

### Goal

Automatically store new photos as WebP at or below 100,000 bytes and convert
existing readable JPEG photos once on the device, with recoverable original data.

### Tasks

1. [x] Bundle a local WebP encoder, retain the measured 100 kB cap, and include
   encoder assets in production/offline output.
2. [x] Add optional `photo_webp` in schema v3 without repurposing `photo_jpeg`;
   retain original schema snapshots and a downloadable pre-conversion recovery.
3. [x] Verify transactional JPEG conversion, retry after failure, unchanged
   WebP on subsequent reloads, and exact non-photo record preservation.
4. [x] Version WebP archives, keep historical CSV/Parquet/archive/recovery data
   readable, and check local/Drive round trips and compatibility notices.
5. [x] Run build, Safari-first photo/upgrade/offline checks, Firefox/OPFS upgrade
   checks and production subpath/header verification; document remaining limits.

### Acceptance Criteria (Stage 54 Gate)

- Taking/selecting a photo produces a valid WebP of at most 100,000 decoded
  bytes. Source file size is not an upload restriction; dimensions/proportions,
  transparency, preparation state and recoverable processing errors work.
- Before converting any saved JPEG, persist an immutable downloadable recovery.
  Conversion updates only photo fields in one transaction; IDs, relationships,
  timestamps, nulls, comments and binary64 values remain exact. Failed encoding,
  recovery-copy or storage commit preserves original data and permits retry.
- Converted JPEG fields become null and the WebP field holds the measured result;
  existing WebP bytes are never recompressed on reload. Undecodable historical
  JPEGs failing marker validation remain intact with an IO notice; decode/encode
  failures stop migration recoverably with original data intact.
- Historical JPEG fields and old backups remain readable. Format 4/schema 2
  explicitly describes the additive WebP column; old formats 1/2/3 retain their
  contracts. New archives preserve declared legacy bytes/text independently.
- Populated previous-build OPFS and IndexedDB collections survive same-profile,
  same-origin replacement/reload and injected failures. Offline cold selection
  uses bundled encoder assets. Local build/assets/isolation checks pass.

### Verification — 2026-10-29

- Added `@jsquash/webp` 1.5.0 and its locked wasm-feature-detect dependency using
  the existing project `.venv`. Same-origin, Vite-managed scalar/SIMD Wasm and
  glue code enter the generated offline manifest. Added the distributed jSquash,
  libwebp and wasm-feature-detect license notices. New selections use WebP;
  quality/dimension trials accept only measured outputs at or below 100,000 bytes.
- Database schema v3 adds nullable `photo_webp`. Original v1/v2 schemas remain
  readable; `schema-v2-before-webp` retains the pre-ALTER snapshot. Before photo
  conversion, the existing immutable import recovery mechanism records a
  downloadable original collection. Photo updates and IndexedDB publication use
  the existing transaction protocol. The additive `photo-webp-migration-v1`
  marker is saved after durability and skips subsequent conversion. Historical
  imports and old recovery payloads keep their original JPEG bytes.
- `test:photos` passed in isolated desktop Safari/IndexedDB and headless
  Firefox/OPFS. Both verify recovery-write failure, rollback after a first JPEG
  update, original input bytes on retry, every non-photo exported CSV value
  including microseconds/binary64 precision, preserved damaged legacy bytes,
  downloadable pre-conversion copies and exact WebP/no extra copies on reopen.
  Safari additionally verifies failed IndexedDB snapshot publication preserves
  the exact original snapshot bytes. Logs:
  `.cache/stage54-photo-faults-safari.log`,
  `.cache/stage54-photo-faults-firefox.log`.
- Six real browser-encoder fixtures passed on both browsers: high detail,
  quality-only adjustment, portrait, panorama, transparent small source and a
  small PNG padded beyond 30 MB. Detailed output was 99,234 bytes in Safari and
  99,280 bytes in Firefox; moderate fixtures were 98,768/98,710 bytes with their
  dimensions retained. This establishes the byte cap with these synthetic inputs,
  not physical iPhone decoding capacity or visual label readability for all bags.
- Actual generated-worker `test:offline` passed in Firefox/OPFS against
  `6ec3ef8`: original collection/non-photo fields, historical backups and old
  immutable recoveries survive the same-profile/origin replacement. A cold
  document selects, encodes and saves a new WebP with all origin traffic
  disconnected; subsequent reload/backup/recovery retains its exact bytes.
  Missing/corrupt/interrupted/quota-failed updates and failed startup preserve
  data and the previous coherent shell. Log: `.cache/stage54-offline-firefox.log`.
- Earlier full-suite attempts exposed outdated assertions for the JPEG label,
  nullable bean shape and legacy archive version. Updated those expectations for
  WebP/schema 2/format 4 while retaining the underlying fidelity/rollback checks.
  The first populated Safari run also found the damaged-photo notice consumed
  phone form height; moved that notice into IO and rechecked the form gate.
  An initial focused harness imported a second Vite/HMR database URL; the test
  now uses the application's actual resource URL, preserving ownership locking.
- Firefox `/CoffeeOS/` production and helper checks passed, including the
  previous isolation-worker replacement, helper BroadcastChannel, helper-only
  header exception and preview COOP/COEP headers. Safari's offline and populated
  upgrade runs also passed the production subpath, generated worker/Wasm and
  cold-offline gates. An additional standalone Safari helper run could not start
  because a separate Safari WebDriver session was in use; the Firefox helper run
  passed. Logs: `.cache/stage54-production-firefox.log`,
  `.cache/stage54-offline-safari.log`, `.cache/stage54-offline-firefox.log`.
- Versioned archive, backup interoperability, local/Drive compatibility and
  populated previous-build upgrade checks passed. Safari and Firefox upgrade
  runs exercised IndexedDB and OPFS respectively, retaining historical backups,
  original recovery copies and every non-photo field across replacement/reload.
  Injected startup, migration, recovery, snapshot and worker failures preserved
  existing data. Logs: `.cache/stage54-backups-complete.log`,
  `.cache/stage54-backup-interoperability-final.log`,
  `.cache/stage54-upgrade-safari-complete.log`,
  `.cache/stage54-upgrade-firefox-final.log`,
  `.cache/stage54-drive-firefox.log`, `.cache/stage54-safari-complete.log`.
- Final isolated Firefox rerun passed `TEST_FIREFOX=1 uv run npm run test:photos`:
  OPFS migration rollback/retry, all six compression fixtures (largest source
  32.5 MB, output 58 B; detailed fixture output 99,280 B), form save/reset,
  expanded view, CSV/Parquet round trips, reload and invalid-image handling.
  `uv run npm run build` and `git diff --check` passed. Production assets include
  both scalar and SIMD WebP encoders. No deployment or normal browser collection
  was used. Physical iPhone/iPad camera/library, visual readability, encoding
  latency, Home Screen/storage lifecycle and deployed-host header checks remain
  unverified.

## Stage 55: Centered Brew Editor and Phone Horizontal Scroll Containment

- [x] **Status:** Complete locally; desktop Safari and `/CoffeeOS/` production
  checks passed. Physical-device and deployed-host checks remain unverified.

### Goal

Keep the brew session editor centered and comfortably sized on larger screens,
while retaining the existing phone layout without sideways page scrolling.

### Tasks

1. [x] Cap and center the entire editor, including its pinned action row.
2. [x] Contain scaled layout overflow and keep the editor body scrolling vertically.
3. [x] Verify desktop widths, phone/landscape geometry, safe areas, labels,
   pinned actions, smaller-screen scrolling, save/reload and production subpaths.
4. [x] Run the build and record checks and remaining device limitations.

### Acceptance Criteria (Stage 55 Gate)

- At 1024, 1440 and 1920 CSS pixels wide, the editor is centered and no wider
  than 712 CSS pixels; actions align with the measurement fields.
- Phone layouts, including 393×852 for iPhone 15 Pro, have no horizontal page
  or editor-body overflow. Existing scaling, safe-area spacing and pinned
  actions remain intact; short/landscape layouts can still scroll to all fields.
- Build and isolated desktop Safari checks pass, including existing editor
  interactions and write/reload coverage. Relative production assets and local
  isolation headers remain valid. Physical iPhone checks are explicitly recorded
  as unverified if no device is available.
- This change touches styling and layout verification only; record formats,
  storage identities, persistence, dependencies and deployment origin are unchanged.

### Verification — 2026-10-29

- `uv run npm run build`, JavaScript syntax checks, and scoped whitespace checks
  passed with the existing project `.venv` and its local Node.
- The complete `uv run npm run test:safari` suite passed in isolated desktop
  Safari 27.2 on macOS. Brew create/edit/save/reload coverage passed. The editor
  layout matrix passed at 320×568, 320×852, 375×667, 375×812, 393×680,
  393×852, 430×932, 852×393, 1024×768, 1440×900 and 1920×1080, with and
  without safe-area insets. It confirmed the panel and action row stay centered
  and aligned, the page/body have no horizontal overflow, all input labels focus
  their controls, short views retain vertical scrolling, and the chart/actions
  keep their expected sizing. The phone viewport is an exact-size Safari iframe;
  it does not substitute for a physical iPhone.
- Built output passed isolated Safari startup and create/edit/save/reload at the
  production `/CoffeeOS/` subpath. Generated application assets resolved under
  that subpath on the same origin. The dev server and built `/CoffeeOS/` host
  returned HTTP 200 with COOP `same-origin` and COEP `require-corp`. Reload preserved the
  session ID, exact dose precision and comment. Screenshots:
  `.cache/stage55-editor-desktop.png` and `.cache/stage55-editor-phone.png`.
- The shared workspace contains a separate ongoing Stage 54 update. Its files
  and verification record are preserved; this stage records only the editor work.
- Live deployed-host headers and physical iPhone/iPad touch, keyboard, Home
  Screen and storage lifecycle behavior remain unverified. No data schema,
  storage identity, dependency, backup format or deployment origin changed.

## Stage 56: Explain Recovery Backup Sources

- [x] **Status:** Complete locally; build and whitespace checks passed.

### Goal

Explain why on-device recovery copies appear in IO and how they differ from
manual local backups.

### Tasks

1. [x] Describe the operations that create recovery copies and their on-device
   storage location.
2. [x] Explain that users only need to download/import a recovery copy when
   restoring earlier data.
3. [x] Build and check the documentation/code diff.

### Acceptance Criteria (Stage 56 Gate)

- IO recovery help mentions import overwrites, Drive restore changes, and the
  one-time JPEG-to-WebP conversion as sources of recovery copies.
- The text says copies stay on this device and are only needed to recover earlier
  data, without implying a routine merge is necessary.
- Build and whitespace checks pass; persistence behavior is unchanged.

### Verification — 2026-10-29

- Updated the recovery help in `src/views/ioView.ts` to name the three triggers,
  local storage, and the recovery-only use case.
- `uv run npm run build` and `git diff --check` passed. This copy change does not
  alter storage, backup contents, import behavior or recovery retention.

## Stage 57: Remove Recovery Backup Controls from IO

- [x] **Status:** Complete locally; build and delegated desktop Safari checks
  passed. Physical-device and deployed-host checks remain unverified.

### Goal

Keep IO focused on ordinary Drive and local backup/import tasks by removing the
recovery-copy section and its prepare/download interaction.

### Tasks

1. [x] Remove recovery markup, handlers, listing/refresh observer and unused styles.
2. [x] Remove import/Drive help pointing to recovery downloads and update current
   documentation and existing browser checks.
3. [x] Preserve all internal pre-migration/import safeguards, existing recovery
   records, storage identities, backup formats and normal backup operations.
4. [x] Run build, Safari backup/Drive/application checks and production subpath
   and isolation-header checks; record results and outstanding environments.

### Acceptance Criteria (Stage 57 Gate)

- IO contains no recovery section, prepare/download controls, recovery listing
  observer or help directing users to the removed controls.
- Local export/download/share, archive preview/merge, historical imports and
  Drive restore continue to work; navigation and writes survive reload.
- Existing internal recovery API/rollback checks pass. No stored records,
  recovery keys/payloads, migrations, storage identifiers, dependencies,
  service workers or backup formats change.
- Build, desktop Safari regression checks, relative `/CoffeeOS/` production
  assets, COOP/COEP headers and whitespace checks pass. Physical-device,
  deployed-host and any untested upgrade paths are stated explicitly.

### Verification — 2026-10-29

- Removed the IO recovery card and listing/download handlers, related CSS and
  obsolete local/Drive help. Internal recovery creation/access is unchanged;
  no saved copies are deleted. Updated existing backup/Drive checks to accept
  clean IO while retaining their internal recovery and rollback coverage.
- `uv run npm run build` passed with Node inside the existing project `.venv`.
  Following the user's request, remaining test execution was delegated to Luna;
  the already-started Safari backup run completed with exit code 0.
- Desktop Safari 27.2 `test:backups` passed archive/legacy compatibility, exact
  photo/precision data, immutable recovery access, injected recovery failures,
  atomic rollback, export/download/share, preview/merge/cancel/retry and reload.
  `test:drive` passed helper authorization, 31 adapter checks, history, merge/
  replacement, recovery/rollback and the cleaned IO assertions. Drive network
  behavior was mocked; this does not establish live Google success. Logs:
  `.cache/stage57-backups-safari.log`, `.cache/stage57-drive-safari.log`.
- The full `uv run npm run test:safari` passed startup/navigation, bean/session
  writes and reload persistence, responsive layouts/gestures, historical
  CSV/Parquet imports, commit failures, stale drafts and runtime-worker checks.
  `tests/drive-isolation.mjs` passed production `/CoffeeOS/` relative assets,
  previous isolation-worker handling and main/helper header checks. Direct dev
  `/` and preview `/CoffeeOS/` requests returned HTTP 200, COOP `same-origin`
  and COEP `require-corp`. Logs: `.cache/stage57-safari.log`,
  `.cache/stage57-production.log`.
- Changed test-file syntax and whitespace checks passed. The backup suite's
  generated example archive was restored byte-for-byte from HEAD. No normal
  browser collection was used or deployment performed.
- This is a UI-only change; database/startup/format/dependency/service-worker/
  deployment implementations are unchanged. The previous-build populated OPFS/
  IndexedDB upgrade matrix was not rerun. Physical iPhone/iPad touch, keyboard,
  Home Screen/storage lifecycle and deployed-host headers remain unverified.

## Stage 58: Desktop Brew Editor Proportions with an Unchanged Phone Layout

- [ ] **Status:** Implementation complete; build and focused Safari visual checks
  passed. Full regression execution is reserved for the user after handoff.

### Goal

Preserve the exact iPhone 15 Pro editor composition and similar phone layouts,
while giving desktop windows a readable chart and appropriately sized controls.

### Tasks

1. [x] Review the existing phone and desktop editor proportions and identify the
   chart's dependence on the height remaining above the measurement fields.
2. [x] Add a desktop-only layout at 1000 CSS pixels: centered panel up to 1200px,
   chart beside measurements, and compact right-aligned Cancel/Save actions.
3. [x] Preserve all existing rules below the breakpoint, DOM order, accessible
   labels, data handling and pinned actions. Update existing layout assertions
   for the desktop composition, breakpoint boundary and short desktop scrolling.
4. [x] Build, compare phone geometry/screenshots, visually inspect desktop output,
   and check local isolation headers and production asset URLs.
5. [ ] Run the full regression suite after implementation handoff (user-owned).

### Acceptance Criteria (Stage 58 Gate)

- The 393×852 editor with simulated safe areas is visually identical to the
  previous stylesheet; other checked phone/compact dimensions retain geometry.
- From 1000px wide, the chart sits beside the fields, its plotted square is at
  least 350px across at the checked desktop sizes, and Cancel/Save are 112px/
  168px wide. The centered editor is at most 1200px wide.
- The editor and document have no horizontal overflow. Actions remain pinned;
  scrolling keeps fields accessible in shorter windows. Existing labels,
  validation, editing, saving and persistence pass the subsequent full suite.
- Build, local COOP/COEP headers and relative `/CoffeeOS/` entry assets pass.
  Storage, formats, startup, dependencies, service workers and origin remain
  unchanged. Physical-device and other unverified paths are stated explicitly.

### Verification — 2026-10-29

- `uv run npm run build` passed using the existing project's Node environment.
  Updated layout-check syntax and `git diff --check` passed.
- Focused isolated desktop Safari visual review used the actual populated edit
  form and exact-size frames at 320×568, 375×667, 393×680, 393×852, 430×932,
  852×393, 999×900, 1000×600, 1024×768, 1440×900 and 1920×1080, each with
  zero and simulated 59px top/34px bottom safe areas. All measured editor,
  heading, chart, bean/measurement field and action rectangles below 1000px
  matched the original stylesheet exactly. The before/after 393×852 safe-area
  PNG files have identical SHA-256 hashes. No horizontal overflow was found.
- Desktop plotted squares measured approximately 384–452px across. At 1440×900,
  the plot grew from 330px to 452px; its size now follows its column width.
  Focused checks confirmed side-by-side placement, compact actions and pinned
  action bottoms. Inspected the actual desktop window and phone/desktop frame
  screenshots. Artifacts: `.cache/stage58-layout.log`,
  `.cache/stage58-393-before.png`, `.cache/stage58-393-after.png`,
  `.cache/stage58-1440-before.png`, `.cache/stage58-1440-after.png`, and
  `.cache/stage58-desktop-window.png`.
- Local dev `/` and production preview `/CoffeeOS/` returned HTTP 200 with
  COOP `same-origin` and COEP `require-corp`. Generated JavaScript, preload and
  CSS entry assets resolved successfully beneath `/CoffeeOS/assets/`.
- Per the user's instruction, the full suite and updated shared editor checks
  were not executed. Full navigation/write/reload regressions, error states,
  short-window scroll interactions and production browser startup remain for
  that run. Phone checks used desktop Safari frames, not a physical iPhone;
  touch, native keyboard/viewport, Home Screen behavior and deployed-host
  headers remain unverified. No deployment was performed. Previous-build
  populated OPFS/IndexedDB upgrades were not rerun for this CSS-only update.

## Stage 59: Independent Test Runner Skill and Complete Regression Harness

- [x] **Status:** Complete locally; skill validation, build and focused harness/
  browser checks passed. The full application matrix awaits the test runner.

### Goal

Allow any model to run the maintained automated suite without implementation
knowledge and hand actionable failures to an implementer through `TESTS.md`.

### Tasks

1. [x] Add a repository-local test skill and explicit implementer/test-runner roles.
2. [x] Register existing regressions, discover new Node tests automatically, and
   reject unregistered test files so future coverage cannot silently disappear.
3. [x] Automate isolated browser/server setup, sequential execution, deadlines,
   cleanup, logs and failure/blocker reporting without touching user data.
4. [x] Keep generated backup artifacts outside tracked fixtures; document
   automated coverage, prerequisites, handoff and remaining manual gates.
5. [x] Run build and focused harness checks; leave full application regression
   execution to the test-runner identity.

### Acceptance Criteria (Stage 59 Gate)

- `$coffeeos-tests` and `uv run npm test` select the same maintained full suite,
  including Safari/IndexedDB, Firefox/OPFS, populated historical/recent upgrades,
  offline, backups/PyArrow, photos, Drive mocks, layout and prior regressions.
- New `*.test.mjs` files are discovered; orphan test scripts fail inventory.
  Missing prerequisites, failures, timeouts and interrupted runs cannot pass.
- Tests run sequentially with owned local servers, isolated profiles, bounded
  execution and cleanup. Existing fixtures and normal browser data are preserved.
- Full runs write concise actionable issues to `TESTS.md` and detailed ignored
  logs/summary; clean runs leave it empty unless unresolved findings already exist.
- Implementers consume findings first and run focused checks. Test runners only
  test/report. Build and focused harness validation pass; unrun paths are recorded.

### Verification — 2026-10-29

- Added `.agents/skills/coffeeos-tests/SKILL.md`, root `TESTS.md` (zero bytes),
  role/handoff instructions and `tests/README.md`. Test runners only execute/report;
  implementers resolve findings first and maintain executable coverage. The skill
  creator validator passed; its PyYAML dependency was installed only into ignored
  `.cache/skill-validator`, without changing app dependencies or lockfiles.
- `uv run npm test -- --list` lists 34 suites, plus the inventory gate. Existing
  entry points/shared helpers are registered; new nested `*.test.mjs` files are
  discovered automatically. `uv run npm run test:inventory` passed. The harness
  rejects omitted source files and ignores inherited selection flags. Required
  browser/Python prerequisites, unavailable checks and skipped/todo Node assertions
  cannot silently count as passing.
- `uv run npm run test:harness` passed all 10 checks, including miniature-project
  coordinator runs for failures, continuation, dependency blockers, clean/dirty
  handoff behavior, preservation of prior findings, skipped coverage, interruption
  reporting, deadlines and exclusive lock cleanup. These synthetic full runs do
  not execute the real application matrix. Validation caught Node's inherited
  internal test context suppressing nested execution; the coordinator now clears
  it and requires completion counters before accepting a Node-suite result.
  Final `uv run npm test -- --only node-tests` passed automatic discovery and all
  harness checks through the actual coordinator, with no findings or leftover
  lock: `.cache/test-runs/2026-10-29T19-04-05.311Z-90582/summary.json`.
- `uv run npm run build` passed in the existing project Node environment. Focused
  managed dev/preview checks passed main/helper COOP/COEP and relative production
  assets; isolated Safari production-helper checks and Firefox OPFS diagnostics
  passed. Evidence: `.cache/test-runs/2026-10-29T18-56-25.407Z-89312/`.
  The first sandboxed attempt explicitly blocked local sockets; its results remain
  in `.cache/test-runs/2026-10-29T18-56-00.372Z-89111/`. Repeating the affected
  focused checks with authorized local-socket access passed.
- Adapted the dormant Firefox form-count assertion to the current four forms.
  Safari's production variant now keeps dev-module fault injection in its dev
  run while exercising the built UI. `--only production-safari,production-firefox`
  passed: Safari startup/navigation, writes, charts/editor layouts, historical IO
  imports and reload; Firefox production startup, ownership exclusion, same-origin
  runtime assets and reload. Evidence:
  `.cache/test-runs/2026-10-29T18-57-42.798Z-89584/`.
- Generated backup examples no longer overwrite tracked fixtures. Focused Safari
  backup/Python checks passed historical archives, DEFLATE/malformed Parquet inputs,
  candidate output and exact restored fields, microseconds, nulls and binary64.
  Final `--only python-roundtrip-safari` automatically selected Python fixture and
  Safari backup prerequisites and passed all four gates including inventory.
  Evidence: `.cache/test-runs/2026-10-29T19-01-20.305Z-90144/`. Tracked fixture
  files are unchanged; focused runs leave `TESTS.md` unchanged. Whitespace checks
  passed. Existing Stage 58 stylesheet/editor-test changes remain preserved.
- This update changes test tooling/instructions only; storage/startup/schema,
  formats, runtime dependencies, service worker, deployment and origin are
  unchanged. The complete 34-suite matrix, populated legacy/recent OPFS/IndexedDB
  upgrade replacements, offline matrix, MVP/reduced-motion variants and backup
  memory stress were not executed in this implementer task. They are registered
  for the independent test runner. Physical iPhone/iPad touch, keyboard/viewport,
  Home Screen/storage lifecycle, live Google and deployed-host headers remain
  unverified. No deployment or normal browser collection was used.

## Stage 60: Separate Test Runner and Implementer Instructions

- [x] **Status:** Complete; instruction preservation, links, skill validation,
  build and test inventory passed.

### Goal

Keep the root agent instructions short so test runners stop after their role
section and implementers load the remaining project guidance separately.

### Tasks

1. [x] Route test runners from `AGENTS.md` to the dedicated skill with an explicit
   stop before the implementer section.
2. [x] Move the implementer handoff and all remaining project instructions into
   `AGENTS_implementer.md`, preserving their requirements.
3. [x] Make test-runner setup self-contained in its skill and update the harness
   guide's bootstrap reference.
4. [x] Verify preserved instructions and links, validate the skill, run the build
   and test inventory, and check whitespace.

### Acceptance Criteria (Stage 60 Gate)

- Test runners can complete setup and reporting from the root role section and
  dedicated skill without reading `AGENTS_implementer.md`.
- Implementers are explicitly required to read `AGENTS_implementer.md` before
  changes; all prior handoff, planning, data-preservation, tooling, application
  and verification requirements remain available there.
- Documentation links resolve, skill validation, build and test inventory pass,
  and application code, storage, formats and dependencies remain unchanged.

### Verification — 2026-10-29

- Root `TESTS.md` was empty before editing; no pending findings needed fixes.
- Compared the new implementer file against the original root instructions:
  the handoff and all subsequent sections are preserved, with the former
  "skill above" reference replaced by a direct link. All local Markdown links
  in the routing, implementer, test skill and harness guide files resolve.
- The skill creator's `quick_validate.py` passed using the existing ignored
  validator dependencies. `uv run npm run build`, `uv run npm run test:inventory`
  and `git diff --check` passed. Node resolves inside the project `.venv`.
- This update only reorganizes instructions/documentation; no application,
  storage, format or dependency changes. Full regression, browser, physical
  iOS, live Google, deployed-host and populated-upgrade checks are not run for
  this documentation update.

## Stage 61: Repair Historical and Recent Upgrade Fixtures

- [x] **Status:** Complete; all seven focused upgrade variants, build, inventory
  and harness checks passed. A short browser lifecycle follow-up passed after
  one transient cleanup permission error.

### Goal

Resolve the five upgrade failures in `TESTS.md` while retaining original schema
migration, JPEG conversion and recent-build data-preservation coverage.

### Tasks

1. [x] Seed only public features available in each historical build and use the
   explicit historical import options for whitespace fields and damaged photos.
2. [x] Preserve exact old recovery bytes and distinguish first JPEG conversion
   from recent builds whose migration already completed.
3. [x] Register a pinned pre-WebP baseline on both backends so the recent `HEAD`
   baseline cannot silently retire JPEG conversion assertions.
4. [x] Apply the isolation-only worker fixture policy to both served builds and
   assert it, leaving real production-worker coverage in the offline suites.
5. [x] Run the build, inventory, harness checks and the seven focused upgrade
   variants; resolve verified findings in `TESTS.md` and retain any blockers.

### Acceptance Criteria (Stage 61 Gate)

- Schema-v1, pre-WebP and recent builds seed successfully through their existing
  APIs; strict validation of ordinary new uploads/imports remains intact.
- Isolated Safari/IndexedDB and Firefox/OPFS upgrades preserve records, IDs,
  relationships, timestamps, nulls, comments, precision and old CSV/Parquet.
- Pre-WebP upgrades convert JPEGs once with an immutable recovery; recent builds
  preserve photo fields/fingerprints and historical recovery metadata/bytes.
- Failed-startup, rollback, lock, editing/deletion and reduced-motion regressions
  complete; build, harness checks, inventory and whitespace checks pass.
- Resolved findings are removed only after focused verification, with evidence
  recorded here. The full suite remains assigned to the test runner.

### Verification — 2026-10-29

- Read both pending findings before edits. Their failures originated in setup:
  schema-v1 predates `captureDriveSnapshot`, and recent imports require explicit
  preservation of legacy whitespace. Damaged new photo creation also conflicts
  with the current upload contract; fixture setup now uses historical import.
- Application code, runtime dependencies, storage identifiers/formats, startup,
  service workers, deployment and origin are unchanged.
- The first focused run passed both schema-v1 variants and exposed two further
  fixture issues: the damaged-photo data URL needed CSV quoting, and newer
  previous builds could not activate an offline worker whose response had the
  fixture's extra bytes. Both served builds now use the intended isolation-only
  template; executable assertions reject accidental production manifests here.
  Real generated-worker coverage remains in the separate offline matrix.
  Diagnostic evidence: `.cache/test-runs/2026-10-29T19-23-24.769Z-93960/`.
- `uv run npm run build`, `uv run npm run test:inventory`, all 10 checks in
  `uv run npm run test:harness`, and `git diff --check` passed.
- All seven focused upgrade variants passed: `upgrade-legacy-safari`,
  `upgrade-jpeg-safari`, `upgrade-recent-safari`, `upgrade-legacy-firefox`,
  `upgrade-jpeg-firefox`, `upgrade-recent-firefox` and
  `upgrade-reduced-motion-firefox`. These exercise same-profile/origin populated
  IndexedDB and OPFS replacement/reload, original CSV/Parquet, exact collection
  fields, immutable recoveries, conversion versus completed migrations, startup
  failures, lock exclusion, swipes, editing/deletion and transactional rollback.
  Evidence: `.cache/test-runs/2026-10-29T19-30-01.746Z-94854/summary.json`.
- That selection exited nonzero solely because resource cleanup reported
  `kill EPERM`, after every upgrade suite passed. Process inspection found no
  surviving test-owned browser/driver process. A short managed
  `--only diagnostics-safari,diagnostics-firefox` follow-up passed both suites,
  inventory and cleanup with exit zero:
  `.cache/test-runs/2026-10-29T19-44-26.170Z-96175/summary.json`.
  No upgrade suites were repeated for this cleanup check.
- Removed the five resolved upgrade findings from `TESTS.md` after verification;
  it is now empty. The complete application suite remains assigned to the test
  runner. Physical iPhone/iPad touch, keyboard/viewport, Home Screen/storage
  lifecycle, live Google and deployed-host checks remain unverified. No deployment
  or normal browser collection was used.

## Stage 62: Streamline Regression Ownership and Make Firefox Opt-In

- [x] **Status:** Complete; build, inventory, all 11 harness checks and affected
  Safari functional, compatibility, offline and smoke suites passed.

### Goal

Shorten routine verification by testing current functional behavior once per
selected browser, retaining historical compatibility checks, and making every
Firefox/non-Safari variant and coarse memory profiling explicitly opt-in.

### Tasks

1. [x] Limit historical upgrade variants to migration, exact data/recovery and
   backup compatibility, failure/lock safety and a short edit/write/delete/reload.
2. [x] Move startup faults and extensive bean/session workflows to the current
   production functional suite; run photo workflows once per selected browser.
   Remove their duplicate calls from Safari dev/production smoke entry points.
3. [x] Give Drive restore/recovery a single owner and reduced motion a small
   dedicated suite without historical fixture preparation.
4. [x] Keep functional unique-photo/DEFLATE backup stress routine; make process
   RSS sampling an extended profiling option.
5. [x] Default to Safari plus local Node/Python checks; require explicit browser
   CLI selection for every Firefox variant, including its Python round trip.
   Make the generic `test:db` script Safari-first with `test:db:firefox` opt-in.
6. [x] Verify build, inventory, harness selection/reporting, affected Safari
   workflows, all three Safari upgrade baselines and real offline behavior;
   document coverage ownership, opt-in commands and remaining unverified paths.

### Acceptance Criteria (Stage 62 Gate)

- `uv run npm test` and its default `--list` contain no Firefox/non-Safari
  browser resources, including via dependencies; `--extended` adds RSS only.
  `--browser firefox`, `--browser all`, or named `--only` suites explicitly opt
  in. Missing optional browsers cannot block a routine Safari run.
- Every existing regression remains registered. Historical baselines retain
  schema-v1, pre-WebP and recent populated migration, exact records and recovery
  hashes, old CSV/Parquet and archive round trips, failed-open preservation,
  ownership locking and post-upgrade editing/writes/deletion/reload.
- Detailed editing/deletion rollback, startup/worker failures and durable-byte
  guards, history scale, photos and Drive recovery each execute once per
  selected browser/build condition. Reduced motion runs only swipe checks.
- Routine backup suites retain unique-photo STORE/DEFLATE stress; coarse RSS is
  explicitly extended. Opted-out suites are recorded separately from results.
- Build, inventory, harness and affected Safari checks pass. Evidence and
  timings are recorded without claiming an unexecuted complete run or optional
  Firefox/profiling coverage passed. `TESTS.md` findings remain preserved.

### Verification — 2026-10-29

- Root `TESTS.md` was empty before changes; there were no pending findings.
- Application code, dependencies, database/storage identities, formats, runtime
  startup, service workers, deployment and origin are unchanged. Production
  test hooks and injected workers remain confined to ignored fixtures.
- `uv run npm run build` and `uv run npm run test:inventory` passed. All 11
  harness tests passed, including default Safari filtering, explicit Firefox
  and extended selection, prerequisite closure, coordinator opt-in execution,
  inherited flag removal, findings preservation, timeouts and cleanup.
- Initial sandboxed browser execution was blocked by localhost socket access:
  `.cache/test-runs/2026-10-29T19-59-16.650Z-97518/summary.json`. The affected
  focused checks were restarted with authorized local server/browser access;
  original evidence is retained. Focused runs leave `TESTS.md` unchanged.
- The affected Safari selection passed all 11 gates (inventory plus ten suites):
  current production review/photo checks, backup/Python fixture and round trip,
  Drive, all three populated historical/recent upgrades, and real offline
  startup/update/write/backup checks. Evidence:
  `.cache/test-runs/2026-10-29T19-59-25.073Z-97727/summary.json`.
  Review took 101.1s, photos 66.7s, backups including unique-photo/DEFLATE stress
  14.1s, Drive 15.0s and offline 34.8s. Schema-v1/pre-WebP/recent Safari upgrades
  took 21.3/17.2/14.5s (53.0s combined), compared with 197.5/123.1/121.4s
  (442.0s combined) in the prior recorded Stage 61 run. These are focused-run
  measurements, not a benchmark of the complete routine matrix.
- Final managed `--only node-tests,db-safari,production-safari,server-contracts`
  passed all six gates including the build and inventory, after removing shared
  helpers from smoke entry points. This retained Safari dev failure/ownership
  checks and production UI, chart/editor, CSV import and reload checks; local
  server checks verified main/helper isolation headers and relative subpath
  assets. Evidence:
  `.cache/test-runs/2026-10-29T20-04-57.991Z-98840/summary.json`.
- Final `uv run npm run test:harness` passed all 11 tests after adding explicit
  summary checks that opted-out coverage is neither executed nor reported as
  passed. Default `--list` contains 19 Safari/local suites; all variants remain
  visible via `--list --browser all --extended`. Dependency guards reject a
  mislabeled prerequisite instead of silently launching an optional browser.
  Final inventory and whitespace checks passed; `TESTS.md` remains zero bytes.
- Full routine matrix, opt-in Firefox/OPFS/MVP/reduced-motion, extended RSS,
  physical iPhone/iPad touch/keyboard/Home Screen/storage lifecycle, live Google
  and deployed-host headers remain unverified. No normal browser collection or
  deployment is used.

## Stage 63: Filter Brew Sessions by Bean

- [x] **Status:** Complete; build, inventory, focused Safari functional checks
  and local production-subpath/header checks passed.

### Goal

Let users show only a selected bean's brew sessions through a compact filter
beside the brew-history heading, and restore all sessions with a second tap.

### Tasks

1. [x] Add a right-aligned, accessible filter icon beside the heading and count;
   reveal a full-width bean dropdown on the following line when opened.
2. [x] Filter by bean ID, preserve session ordering, update the visible count and
   explain an empty result. Closing clears the selection and hides the dropdown.
3. [x] Retain filtering through tab changes and session editing, saving and
   deletion; refresh bean choices and clear a selection whose bean was removed.
4. [x] Add maintained browser regressions; run the build, test inventory and
   focused Safari checks, and record remaining device/host verification gaps.

### Acceptance Criteria (Stage 63 Gate)

- The icon is aligned to the heading's right edge with a 44px target; its label,
  expanded state and controlled dropdown are accessible. Phone widths do not
  overflow, and the native dropdown uses 16px text with a 44px minimum height.
- The dropdown starts hidden. Opening shows All beans and current beans,
  including beans without sessions. Selection matches IDs rather than names.
  The visible count and empty state reflect the chosen bean; ordering is intact.
- A second icon activation immediately clears filtering, restores all sessions
  and hides the dropdown. Reopening starts with All beans. Rapid toggles cannot
  let an older refresh reapply stale data or choices.
- Navigation and existing edit/save/delete operations work while filtered.
  Choices reflect added/renamed/deleted beans; removing the selected bean clears
  its filter. Filtering itself preserves exact stored records and backup bytes.
- Build, inventory and focused Safari production-subpath regressions pass.
  Physical iOS and deployment checks are reported separately. Database/storage,
  formats, startup, dependencies, service workers and origin are unchanged.

### Verification — 2026-10-29

- Root `TESTS.md` was empty before implementation; no pending findings.
- Added `tests/session-filter-checks.mjs` to the existing current-production
  review suite, which registers it for Safari and the opt-in Firefox variant.
  Safari passed native filter-button activation, initial/all bean choices,
  duplicate-name ID matching, visible counts/order, empty results, clear/reopen,
  rapid toggles and exact record/CSV preservation. Tab navigation, added/renamed
  beans, edit/cancel, moving a session to another bean, creation, deletion and
  clearing a removed bean's selection passed.
- Desktop Safari frame geometry at 320×568, 393×852 and 1440×900 passed:
  right-aligned 44px icon target, dropdown below the header, 16px dropdown text,
  44px field height and no horizontal overflow. Inspected the captured phone
  layout at `.cache/session-filter-safari.png`; frames are layout simulations.
- `uv run npm test -- --only review-safari,server-contracts` passed all four
  gates: inventory, application/configuration type-checking and production build,
  local dev/preview header/assets checks, and the current production Safari
  functional suite. The latter includes existing edit/delete/rollback, chart/
  layout, backup, legacy text, history scale, startup and runtime failure checks.
  Evidence: `.cache/test-runs/2026-10-29T20-59-40.249Z-2009/summary.json`.
  Both isolation headers and relative `/CoffeeOS/` assets passed. A first
  sandboxed attempt built successfully but could not bind localhost sockets;
  the affected checks passed after obtaining local server/browser access.
- `uv run npm run test:inventory`, new helper syntax and `git diff --check`
  passed. `TESTS.md` remains empty. Filtering changes presentation only; database/
  storage identities, schema, formats, startup, dependencies, service workers,
  deployment and origin are unchanged, so populated build-replacement upgrades
  were not rerun. The full suite, optional Firefox, physical iPhone/iPad touch/
  native dropdown/Home Screen/storage lifecycle, live Google and deployed-host
  verification were not run. No deployment or normal browser collection was used.

### Safari automation repair — 2026-10-29 (Stage 64)

- Cause: after the preceding bean-edit navigation/reloads, Safari's automation
  window could be visible but unfocused. WebDriver's element click returned
  without delivering any pointer/mouse/click events, leaving the filter hidden.
  Diagnostics confirmed `document.hasFocus() === false`, a correctly positioned
  unobstructed button, and no events even after a diagnostic 500ms wait:
  `.cache/test-runs/2026-10-29T21-10-29.627Z-4732/review-safari.log`.
- Browser-check requirement: activate the existing isolated Safari window and
  wait for visible focus before each native toggle. After one native click,
  wait for the expected dropdown transition before waiting for list refresh;
  initial list-idle state alone does not establish click delivery. Do not retry
  clicks or substitute scripted activation for native coverage.
- Regression gate: the existing production review sequence, including preceding
  bean-edit reloads and all Stage 63 filtering/layout/exact-data assertions,
  must pass with native opening and closing. Results are recorded in Stage 64.

### Highlight and dropdown motion repair — 2026-10-30 (Stage 66)

- Cause: the shared hover/expanded selector painted a closed button as active
  while mouse hover or mobile Safari's sticky hover remained on the icon.
  The dropdown also switched `display` immediately, and toggle-triggered reads
  briefly inserted a loading paragraph that shifted the list.
- Corrected requirements: only expanded state controls the highlight. Use a
  short 200ms eased height/fade transition with no intentional input delay or
  loading-row flash. Closing immediately clears filtering and makes the
  collapsing dropdown inert and hidden from assistive technology. Reverse
  motion on repeated taps; respect Reduce Motion without delayed cleanup.
- Regression gate: native closing leaves the pointer over a neutral icon;
  opening/closing traverse intermediate heights, interrupted transitions settle
  to the latest state, the collapsed dropdown cannot receive focus, and actual
  reduced-motion CSS removes animation. Preserve all original filter/data gates.
  Verification is recorded in Stage 66.

## Stage 64: Repair Safari Bean Filter Regression

- [x] **Status:** Complete; build, inventory and focused Safari review passed.

### Goal

Resolve the Safari filter regression and retain reliable native-button coverage.
Stage 63 owns the filter behavior and its regression acceptance requirements.

### Tasks

1. [x] Reproduce the reported failure and identify its cause.
2. [x] Correct the affected implementation or browser check and maintain coverage.
3. [x] Run the build, inventory and focused Safari regression; remove resolved
   findings from `TESTS.md` and record evidence.

### Acceptance Criteria (Stage 64 Gate)

- Safari native filter activation reliably opens/closes the dropdown, with the
  Stage 63 selection, clearing, layout and data-preservation checks intact.
- Build, inventory and focused Safari review checks pass; unresolved findings
  and unverified environments remain recorded.

### Verification — 2026-10-29

- Reproduced the reported hidden-dropdown assertion in the focused Safari run:
  `.cache/test-runs/2026-10-29T21-09-28.550Z-4585/summary.json`.
- Initial sandboxed attempt could not bind localhost; reran with local server
  access. Original blocked and failing-run artifacts remain preserved.
- `uv run npm run build`, `uv run npm run test:inventory`, helper syntax and
  `git diff --check` passed after the repair. The maintained Safari filter
  checks passed native toggles, duplicate-name ID selection, counts/order, empty
  results, clear/reopen/races, phone/desktop geometry, exact records/CSV backups,
  navigation and edit/save/delete refresh. The enclosing `review-safari` passed
  in 102.7 seconds, including preceding bean-edit reloads and the remaining
  backup, transaction/conflict, history-scale and runtime-worker regressions.
  Evidence: `.cache/test-runs/2026-10-29T21-11-41.401Z-4925/summary.json`.
- Only the browser-check helper and documentation changed. Application/storage,
  startup, dependencies, service workers, formats, deployment and origin are
  unchanged, so populated build-replacement upgrades were not rerun. Full-suite,
  optional Firefox, physical iOS, live Google and deployed-host verification
  remain assigned to their respective checks; this task uses isolated Safari.

### Handoff — 2026-10-30

- Confirmed the completed focused-run summary and removed the resolved finding
  from `TESTS.md`; the file is now empty.

## Stage 65: Request Browser Test Permissions Before Starting the Matrix

- [x] **Status:** Complete; skill validation, build and inventory passed.

### Goal

Avoid repeated known sandbox setup failures when starting CoffeeOS browser tests.

### Tasks

1. [x] Document the required execution permissions for browser-backed runs in
   the test-runner skill and link them from the harness/implementer instructions.
2. [x] Specify a single setup blocker when permissions are unavailable, while
   preserving failure evidence and application-test retry rules.
3. [x] Validate the skill, build and inventory; record results and limitations.

### Acceptance Criteria (Stage 65 Gate)

- In the known restricted Codex sandbox, runners request local server/browser
  execution permissions on the first browser-backed invocation.
- Local-only checks keep their normal permissions. A denied/unavailable request
  produces one actionable blocker instead of starting a known-blocked matrix.
- Existing isolated-profile, no-settings-change, evidence-preservation and
  genuine-failure rules remain intact; skill validation, build and inventory pass.

### Verification — 2026-10-30

- Prior runs repeatedly failed with `listen EPERM` on `127.0.0.1`; the focused
  Safari run passed with `sandbox_permissions: "require_escalated"` from launch.
  Stage 64 retains both failure and passing-run evidence.
- Added the execution-permission decision to the test-runner skill and linked
  it from `AGENTS_implementer.md` and `tests/README.md`. Known restricted browser
  runs request permission first; local-only checks remain unprivileged. Denied
  or unavailable permission is one setup blocker with unexecuted coverage.
  Unexpected sandbox failures retain their evidence and allow one rerun after
  correcting permissions; genuine application-failure rules remain intact.
- Skill-creator `quick_validate.py` passed using `uv run --with PyYAML` after
  resolving the validator's missing Python dependency in the project-local uv
  cache; no dependency manifests or locks changed. `uv run npm run build`,
  `uv run npm run test:inventory` and `git diff --check` passed.
- This update changes instructions only. The earlier focused Safari run proves
  the authorized execution path; no full suite, denial simulation, optional
  browser, physical iOS, live Google or deployed-host checks were repeated.
  Tool approval still determines whether requested permissions are available.
  Runtime/storage/startup/formats/service workers/deployment remain unchanged;
  populated build-replacement checks were not rerun. `TESTS.md` is empty.

## Stage 66: Clear Filter Highlight and Smooth Dropdown Transitions

- [x] **Status:** Complete; build, inventory, focused Safari functional/motion
  checks and local header/assets checks passed.

### Goal

Repair Stage 63's persistent filter highlight and make opening/closing feel smooth
with a short, reversible animation for the user to evaluate.

### Tasks

1. [x] Tie highlight solely to expanded state, preserving keyboard focus feedback.
2. [x] Animate expansion/collapse and opacity over 200ms without input delay,
   loading-row flashes or animation timers. Make closed controls inert and
   inaccessible, and honor Reduce Motion.
3. [x] Extend maintained Safari filter regressions for neutral closing, animated
   intermediate heights, reversals, accessibility and reduced-motion styles.
4. [x] Run build, inventory and affected Safari/header checks; record evidence
   and unverified physical-device behavior.

### Acceptance Criteria (Stage 66 Gate)

- Closing clears the icon's active color/background while the pointer remains
  over it; keyboard focus remains usable. Original filtering and clearing pass.
- Opening/closing animate smoothly in about 200ms with no intentional delay or
  loading paragraph shifting the list. Rapid taps reverse from the current
  position and finish at the requested state without stale completion callbacks.
- Closed dropdowns occupy zero height, cannot receive focus and are hidden from
  assistive technology. Reduce Motion removes animation without timer delays.
- Existing counts/order/choices, edits/saves/deletions and exact record/backup
  preservation pass. Build, inventory and focused Safari/header checks pass.
- Storage/startup/formats/dependencies/service workers/origin are unchanged;
  physical iOS/Android feel and deployment remain separate verification gates.

### Verification — 2026-10-30

- `TESTS.md` was empty before changes and remains empty.
- Chose a 200ms transition as an initial tuning point: Apple's motion guidance
  favors brief, precise feedback; Material's short transitions use roughly
  150–200ms. This is a UI tuning choice rather than a mandated platform value.
  References: [Apple motion](https://developer.apple.com/design/human-interface-guidelines/motion),
  [Material duration and easing](https://m1.material.io/motion/duration-easing.html).
- Extended the registered `session-filter-checks.mjs` helper. Native Safari
  closing passed neutral icon color/background with the pointer left over it.
  Collapsed controls rejected focus while the toggle retained keyboard focus.
  Animation checks passed immediate state/clearing with no loading paragraph,
  short zero-delay height/opacity transitions, intermediate opening/closing
  heights and reversals during motion. Rapid toggles settled at zero height;
  original choices/count/order/edit/save/delete and exact record/CSV checks passed.
- Simulated Reduce Motion in an isolated Safari layout frame by activating the
  real stylesheet media rules. Closed/open geometry updated immediately, with
  zero transition duration and no active animations; no OS setting changed.
  Existing 320px/393px phone and desktop geometry passed without overflow, and
  the captured phone layout was inspected. The cloned dropdown now preserves
  its actual selected option for that visual artifact.
- `uv run npm run build`, `uv run npm run test:inventory`, helper syntax and
  `git diff --check` passed. The authorized focused
  `uv run npm test -- --only review-safari,server-contracts` passed all four
  gates: inventory, build/type checks, local dev/preview headers and relative
  `/CoffeeOS/` assets, and current-production Safari functional regressions.
  Evidence: `.cache/test-runs/2026-10-30T07-22-16.769Z-10974/summary.json`.
- This changes filter presentation only. Database/storage identities, schema,
  backup formats, startup, dependencies, service workers, deployment and origin
  are unchanged; populated build-replacement upgrades were not repeated. Full
  suite, optional Firefox and physical iOS/Android touch/animation feel, actual
  device Reduce Motion, Home Screen lifecycle, live Google and deployed-host
  checks remain unverified. No deployment or normal browser collection was used.

## Stage 67: Select Brew Measurements for Quick Replacement

- [x] **Status:** Complete; build, inventory and focused Safari measurement
  replacement and edit/reload checks passed.

### Goal

Select the full existing measurement when entering a brew editor field so the
next typed value replaces it without manually moving the caret or deleting digits.

### Tasks

1. [x] Select numeric measurements and brew time on focus and click, including
   clicking an already focused field; preserve normal typing between activations.
2. [x] Extend maintained Safari editing checks for replacement, keyboard focus,
   repeat clicks, empty/zero/decimal values and save/reload fidelity.
3. [x] Run the build, inventory and focused Safari/header checks; record results
   and physical iOS limitations.

### Acceptance Criteria (Stage 67 Gate)

- Dose, water, time, temperature, grind, yield and TDS select their entire value
  when focused or clicked. Repeated clicks select again, and subsequent typing
  continues normally until another activation.
- Decimal values, zero and empty optional measurements remain editable. Native
  typing replaces existing values, extraction updates, and saving/reloading keeps
  the intended values and existing record identity, dates and relationships.
- Comments retain ordinary text editing. Cancelling preserves stored records;
  unchanged saves retain full numeric/timestamp precision and null/text fidelity.
- Build, inventory and relevant Safari checks pass. Physical iPhone/iPad touch
  selection and keyboard behavior are recorded separately from desktop Safari.

### Verification — 2026-10-30

- `TESTS.md` was empty before changes. Added focus/click selection to the six
  numeric measurements and text-formatted brew time in the shared new/edit form.
  Selection runs on activation only, allowing subsequent keystrokes to append.
- Extended the registered `session-edit-checks.mjs` helper. Native desktop Safari
  keystrokes passed full-value replacement for all seven measurements, Tab focus,
  repeated clicks, continued typing, zero, blank optional values, long decimal
  precision, Backspace clearing and live extraction recalculation. Comment focus
  retained normal caret editing. The existing unchanged-save/CSV precision,
  cancel/reopen, rollback/retry, record identity, relationship/date, duplicate
  submission and exact save/reload checks passed with natively entered values.
- Build, inventory, helper syntax, diff checks and local dev/preview isolation
  headers and `/CoffeeOS/` assets passed. Relevant native Safari input and
  edit/reload checks passed. Broader review attempts encountered intermittent
  WebDriver timeout/focus failures; no application cause was confirmed. Logs
  remain under `.cache/test-runs/`. Diagnostic additions were removed and
  `TESTS.md` cleared at the user's request.
- Only editor activation behavior changed; storage/schema/identities, backups,
  startup, dependencies, service workers, deployment and origin are unchanged.
  Populated build-replacement upgrades and the full suite were not run. Physical
  iPhone/iPad touch selection and keyboard/viewport behavior, Home Screen
  lifecycle, optional Firefox, live Google and deployed-host checks remain
  unverified. No normal browser collection or deployment was used.

## Stage 68: Retain Two Google Drive Backups per Local Session and Account

- [x] **Status:** Complete locally; focused Safari and populated IndexedDB/OPFS
  upgrade checks passed. Live Google and physical iOS acceptance remain pending.

### Goal

Keep the latest and previous verified backups for this phone/browser session in
each Google account, progressively removing older owned files without touching
another device's backups or the local collection.

### Tasks

1. [x] Add an app-path/account-scoped localStorage ownership ledger containing
   a stable random session ID, backup IDs, archive hashes and Drive file IDs.
   Preserve tracking across reload, Disconnect, token expiry and account switching.
2. [x] Persist upload intent before sending bytes and tag new snapshots with the
   session ID; reconcile uncertain completion after reload without duplicate uploads.
3. [x] After verified upload, retain the two newest owned files and move older
   tracked files to Drive Trash after rechecking identity. Retry pending cleanup
   on unchanged Sync and finish backlog cleanup before another changed upload.
4. [x] Preserve unknown/foreign files; stop uploads on unusable tracking storage.
   Disclose retention in IO, privacy and Drive documentation, and register focused
   ownership, progressive rotation, reload/cancellation and failure regressions.
5. [x] Run build, inventory, affected Safari checks, headers/subpath and populated
   previous-build upgrades with IndexedDB and OPFS; record results and limitations.

### Acceptance Criteria (Stage 68 Gate)

- Repeated changed syncs retain at most two active tracked files per account and
  local session after successful cleanup. The latest and immediate predecessor
  survive; unchanged Sync uploads nothing and retries any pending cleanup.
- Cleanup requires matching locally recorded IDs/hash, account and server session
  metadata; copied/foreign/untracked files, including pre-update archives, survive.
  Paginated/incomplete history and changed metadata never cause broad deletion.
- New backups are verified before rotation. Failed uploads/verification never
  reduce the two retained verified copies. Cleanup failure preserves a visible successful upload
  outcome, retains extra copies and prevents unbounded further uploads.
- Durable pending intent survives accepted-upload cancellation/reload, reconciles
  without duplicate upload, and produces confirmed file IDs. Blocked/quota/corrupt
  local tracking prevents new uploads and preserves its original contents.
- Existing beans/sessions/photos/precision/IDs, historical CSV/Parquet/archive
  backups and storage identities survive populated build replacement/reload on
  IndexedDB and OPFS. Recoverable startup failures preserve the original data.
- No new authorization scopes, dependencies, archive/database formats, collection
  storage identifiers or deployment origin. Live Google and physical iOS remain
  separately recorded acceptance checks.

### Verification — 2026-10-30

- `TESTS.md` was empty before changes.
- Checked Google's official [trash/delete guide](https://developers.google.com/workspace/drive/api/guides/delete)
  and [files.update API](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/update).
  Cleanup uses `PATCH {trashed:true}` for recoverable removal from active Drive
  history; Google normally removes trashed files after 30 days.
- `uv run npm run build`, `uv run npm run test:inventory`, helper syntax and
  `git diff --check` passed. The authorized focused harness selection
  `drive-safari,authorization-safari,diagnostics-safari,server-contracts,upgrade-recent-safari,upgrade-recent-firefox`
  passed all eight gates (including inventory/build). Evidence:
  `.cache/test-runs/2026-10-30T16-19-24.537Z-17805/summary.json`.
- The maintained Drive helper passed repeated rotation to exactly two tracked
  files, latest/previous IDs and hashes, preservation of untracked/other-phone/
  copied files, paginated history, stable reload/reconnect identity, account
  isolation, cleanup denial and unchanged retry, backlog upload blocking, lost
  successful trash responses, metadata rechecks, incomplete history, corrupt/
  quota/blocked tracking, accepted-upload cancellation/reload reconciliation
  without duplicates, and failed-final-verification preservation.
- Added blocked-read and actual Drive-view cleanup notice/retry checks, then
  reran `uv run npm test -- --only drive-safari`: both gates passed. The UI
  preserved the successful upload plus pending-cleanup notice after history
  refresh, then cleaned up on unchanged Sync without another POST. Evidence:
  `.cache/test-runs/2026-10-30T16-21-52.842Z-18165/summary.json`.
- Populated previous committed build `805d9f6` replacement passed on native
  Safari/IndexedDB and isolated Firefox/OPFS at the same profile/origin/path.
  Both retained four beans, four linked sessions, photos, exact precision/text/
  nulls/dates/IDs and the immutable recovery; historical CSV/Parquet imports,
  archive round trip, reload, failed-startup durable-data preservation, ownership
  locks and focused edit/write/delete/reload passed. Existing Drive restore,
  empty recovery, rollback/races, authorization and sanitized diagnostics passed.
- Main/helper dev/preview isolation headers and production `/CoffeeOS/` relative
  assets passed. Google authorization/Drive were simulated; no live Google calls,
  deployment or normal browser collection was used. Physical iPhone/iPad/Home
  Screen/storage lifecycle, deployed-host headers, full suite and older pinned
  upgrade baselines were not run. `TESTS.md` remains empty.

## Stage 69: Repair Safari Restore and Measurement Replacement Regressions

- [x] **Status:** Complete; focused Safari database/review, production, build,
  inventory and local header/subpath checks passed.

### Goal

Restore the failing Safari backup and brew-edit checks while preserving exact
collection data and the full-value replacement behavior.

### Tasks

1. [x] Diagnose and repair the empty isolated backup-restore fixture without
   weakening saved-storage startup guards or touching the original dataset.
2. [x] Diagnose Safari repeat-click replacement and retain native keyboard,
   continued-typing, numeric precision and save/reload coverage.
3. [x] Run build, inventory, affected Safari suites and local header/subpath
   checks; remove only verified resolved findings from `TESTS.md`.

### Acceptance Criteria (Stage 69 Gate)

- All CSV/Parquet layouts restore into empty isolated storage, including empty
  backups, and the original durable collection is recovered unchanged.
- Native Safari typing after focus, Tab and repeated field clicks replaces the
  entire measurement. Subsequent typing appends; exact edits survive reload.
- Existing rollback, failure recovery and stored-data protection assertions pass;
  build, inventory and focused Safari/header checks pass.
- Preserve other in-progress work. Record remaining manual/full-suite coverage
  and any upgrade verification needed by the final implementation.

### Verification — 2026-10-30

- Read the two existing Safari findings and original full-run evidence at
  `.cache/test-runs/2026-10-30T16-23-57.295Z-18603/summary.json`.
- An unchanged focused reproduction passed both affected suites, confirming
  intermittency rather than a consistently failing application path. Evidence:
  `.cache/test-runs/2026-10-30T16-30-34.520Z-19921/summary.json`.
- Hardened the restore fixture by waiting for the initial session-list read,
  redirecting the native IndexedDB factory's `open` method (including retained
  factory references), tracing actual opened names and awaiting isolated-store
  deletion. Every override still restores independently and original records
  must match exactly after reopening. Application startup guards are unchanged.
- Selected the owned Safari context before native input and added a trusted-click
  delivery barrier before typing, with no click retries. Extended every numeric/
  time field to replace with zero and then the final exact decimal/time value;
  continued typing, clearing, comment caret, rollback and reload checks remain.
- The first verification passed inventory, build, local headers/assets and the
  database suite, then stopped at an existing swipe helper's OS-focus gate before
  reaching measurement typing. Evidence:
  `.cache/test-runs/2026-10-30T16-34-34.306Z-20098/summary.json`.
- Replaced `document.hasFocus()` preconditions in swipe/measurement helpers with
  visible-window checks. The actual trusted contact/drag/click/value assertions
  remain mandatory. [WebDriver's focus rules](https://w3c.github.io/webdriver/#switch-to-window)
  separate selected context from OS focus, and [WebKit's focus issue](https://bugs.webkit.org/show_bug.cgi?id=275326)
  documents successful input delivery with `hasFocus()` false.
- A production-then-review check passed production but exposed an actually hidden
  automation window at the visibility gate. Evidence:
  `.cache/test-runs/2026-10-30T16-37-52.357Z-20344/summary.json`.
  Added shared `showWindow()` setup: select the owned context, restore it via
  [Set Window Rect](https://w3c.github.io/webdriver/#set-window-rect) using its
  existing dimensions, then require visibility before gestures or measurements.
- A further visibility check remained blocked even after restoring the owned
  window. Evidence:
  `.cache/test-runs/2026-10-30T16-39-33.707Z-20535/summary.json`.
  A local diagnostic confirmed window focus, restore, maximize and activation
  all left visibility hidden; `ioreg -n Root -d1` reported
  `CGSSessionScreenIsLocked=Yes`. Final native-input verification requires the
  user to unlock macOS. No screen-lock or browser preferences were changed.
- After desktop unlock, the user closed Safari during the first resumed run;
  its invalid-session cleanup error is retained at
  `.cache/test-runs/2026-10-30T17-16-05.619Z-21099/summary.json`.
  The requested fresh `uv run npm test -- --only review-safari` passed both
  gates (inventory and the entire review suite), with no failed/blocked checks.
  Evidence: `.cache/test-runs/2026-10-30T17-17-08.979Z-21331/summary.json`.
- Native Safari passed trusted swipe contacts/drags and all seven measurement
  fields: focus/Tab replacement, repeated clicks replacing with zero then exact
  values, continued typing, optional clearing, extraction and comment caret.
  Exact unchanged/edit/cancel/save/reload fidelity, rollback/retry, bean/session
  deletion, filtering/animation, backup compatibility, commit failure recovery,
  1,000-session history and runtime-worker failure checks also passed.
- Build, inventory, helper syntax and diff checks passed. Both original findings
  are verified resolved and `TESTS.md` is empty.
- This update changes maintained test setup/helpers only. Application behavior,
  storage identifiers/schema, formats, startup, dependencies, service workers,
  deployment and origin are unchanged; populated build-replacement upgrades
  were not rerun. Full suite, optional Firefox, physical iOS, live Google and
  deployed-host verification remain unexecuted for this task.

## Stage 70: Add Independent Reviewer Role and Commit Coverage Ledger

- [x] **Status:** Complete; workflow, historical boundary, documentation links,
  build and test inventory verified.

### Goal

Make broad code reviews produce actionable evidence with limited check execution,
preserve reviewed commit coverage, and distinguish fixes from independent sign-off.

### Tasks

1. [x] Add the reviewer identity and concise responsibilities/basic-check limits;
   preserve implementer and full-suite test-runner responsibilities.
2. [x] Add `REVIEW.md` and `REVIEW_LEDGER.md`, including stable finding IDs,
   reproducible proof, scoped rechecks, archival and implementer handoffs.
3. [x] Infer older inclusive coverage from report/handover contents and Git commit
   timestamps; leave newer unreviewed ranges for the next reviewer to append.
4. [x] Verify links, role boundaries, historical endpoint, build and test inventory;
   record actual results and limitations.

### Acceptance Criteria (Stage 70 Gate)

- `AGENTS.md` selects three roles. Reviewers inspect code, run basic checks and
  minimal bug reproductions, and report without fixing code or running full suites.
- Findings retain original evidence, stable IDs and regression acceptance gates.
  Implementer fix claims, independent reviewer rechecks and test-runner results
  remain distinguishable; sign-off identifies an exact committed head and scope.
- Reviewers start from the last contiguous covered ancestor, inspect every new
  commit and its affected context, and only then append actual coverage. Partial
  audits, dirty changes and scoped rechecks cannot silently cover skipped commits.
- The historical seed includes the first commit through the last feature covered
  by the updated handover, labels its inference and does not invent sign-offs.
  Newer unreviewed commits are absent from the ledger.
- Documentation links, build and maintained test inventory pass. No application
  behavior, storage, dependency or deployment changes are needed.

### Verification — 2026-10-30

- `TESTS.md` was empty before changes. Added the reviewer workflow and report/ledger
  structure; updated implementer handoff rules and development/testing guidance.
- The handover's newest content explicitly covers Stage 52 offline completion on
  October 29 despite its October 28 filename. Git history maps that update to
  `deaa0d068a927db543707f394f1cea263f4102fe` at `2026-10-29T07:04:27+01:00`.
  Its immediate successor introduces WebP/photo work absent from the handover.
  Seeded root-through-that-commit coverage as inferred legacy; 11 later committed
  changes remain outside the ledger. A live GitHub API read failed, so timestamp
  evidence comes from the immutable local Git committer metadata.
- `uv run npm run build` and `uv run npm run test:inventory` passed. All 20 local
  documentation links/anchors passed, as did root/ancestry/timestamp checks and
  confirmation that the ledger has one inferred row and excludes all 11 newer
  commits. Workflow inspection confirmed separate fix, recheck and full-test
  responsibilities. `git diff --check` passed; `TESTS.md` remains empty.
- Documentation only; no application/test behavior, storage, format, dependency,
  service worker, origin or deployment changes. No current code review, full suite,
  browser or populated-upgrade run was performed as part of this workflow update.

## Stage 71: Clarify Review Scope, Independence and Finding Continuity

- [x] **Status:** Documentation revision complete; execution checks not run,
  as explicitly requested by the user.

### Goal

Revise the Stage 70 reviewer workflow so agents select the intended scope,
substantiate findings and preserve an honest record of inspection and sign-off.

### Tasks

1. [x] Rewrite the reviewer instructions around scope selection, behavioral
   evidence, reporting, finding continuity and independent decisions.
2. [x] Distinguish new-change reviews, whole-codebase audits, explicit targets
   and fix rechecks; define handling of staged, dirty and changing targets.
3. [x] Align role routing, implementer handoffs, the report template, ledger
   guidance and development/testing documentation.
4. [x] Preserve the existing inferred historical baseline and earlier evidence;
   document current verification limits without adding review coverage.

### Acceptance Criteria (Stage 71 Gate)

- Assess-and-edit tasks use the implementer role. Their own checks cannot provide
  independent sign-off; explicit user scope and execution limits take precedence.
- Whole-codebase audits include unchanged subsystems. Scoped rechecks, dirty-tree
  observations and self-checks cannot imply contiguous committed range coverage.
- Findings require concrete impact and reproducible or static evidence, with no
  quota. Investigations remain separate from confirmed defects.
- Original finding IDs/evidence survive archival and remediation. Unresolved,
  awaiting-recheck and deferred findings remain discoverable in the current handoff.
- Sign-off states independence, exact committed target, scope and limitations.
  Initial clean reviews can sign off; scoped fix approval covers only those fixes.
- This task edits documentation only. Build, tests, inventory and executable
  validation are omitted under the user's explicit instruction.

### Verification — 2026-10-30

- Read the proposed workflow, existing role instructions, report/ledger templates,
  relevant plan rules and historical report evidence. `TESTS.md` was empty.
- Rewrote `AGENTS_reviewer.md` and aligned `AGENTS.md`, `AGENTS_implementer.md`,
  `REVIEW.md`, `REVIEW_LEDGER.md`, `README.md` and `tests/README.md`.
- Preserved the legacy endpoint and its source links, clarifying that inherited
  historical coverage is an inference rather than independent inspection of every
  ancestral commit. No review event, finding resolution or sign-off was added.
- This was an implementer documentation revision, not an independent application
  review. No build, test suite, inventory, browser, probe or executable validation
  was run. Prior Stage 70 verification notes remain historical and do not represent
  checks performed for this revision.

## Stage 72: Archive Finished Beans Out of Daily Views

- [ ] **Status:** Implemented 2026-11-29 (`4de96ea`); review REV-20261129-01
  findings F1–F5 implemented and awaiting reviewer recheck (see Review remediation).

### Goal

Let the user archive beans they have finished. Archived beans and their brew
sessions leave the Brew Controller and the default Bean Manager list, but remain
preserved, backed up and reachable from an **Archived** view in Bean Manager,
where they can be unarchived.

### Behavior

Bean Manager:

- The list header shows `Your beans (N)` on the left (N = active beans) and an
  `Archived (M)` toggle on the right (M = archived beans). It behaves like the
  Brew Controller Filter toggle: tap activates it (highlighted,
  `aria-pressed="true"`), another tap returns to the active list.
- The views are mutually exclusive: the default view lists only active beans,
  the Archived view lists only archived beans (most recently archived first)
  under the heading `Archived beans (M)`. The toggle stays visible at `(0)`;
  an empty Archived view explains how to archive a bean.
- Archived cards use a subtly different gray fill (new `--surface-archived`
  token), distinct from the pressed `--surface-raised` state, with text contrast
  unchanged.
- Swiping an active bean right reveals Edit (yellow, still at the left edge)
  and a blue Archive button beside it, 96px each (a 192px reveal). In the Archived view the same swipe
  reveals Edit and Unarchive. Swiping left still reveals Delete in both views.
  The ••• menu offers the same three actions for keyboard/assistive access.
- Archive/Unarchive apply immediately (reversible, no confirmation), remove the
  card from the current view, update both counts and announce the result in the
  existing status region. Committed-write and edit-conflict errors follow the
  existing Edit/Delete handling.
- Expanding an archived bean shows its photo and paged brew history as today;
  this is the only place its sessions remain visible. Editing an archived bean
  keeps it archived. Delete is unchanged (bean and all its sessions).
- Adding a bean from the Archived view creates an active bean and returns to the
  active list to show it.

Brew Controller:

- The feed and its count exclude sessions whose bean is archived.
- The Filter dropdown and the New Session bean picker list only active beans.
  A filter selection whose bean becomes archived resets to All beans.
- If every bean is archived, the New Session empty state points to Bean Manager
  to add or unarchive a bean. There is no archive browsing here.

IO and backups always include archived beans, their sessions and archived state.

### Data model and compatibility

- Add nullable `beans.archived_at TIMESTAMP`, interpreted as UTC like
  `created_at`. NULL means active; a value means archived at that time. Sessions
  are unchanged. NULL as the default matches how data and imports without the
  column already behave (the photo-column precedent), so nothing is backfilled.
- Internal database schema v4. Before `ALTER TABLE beans ADD COLUMN archived_at
  TIMESTAMP`, retain an immutable `schema-v3-before-archive` snapshot, as
  `schema-v2-before-webp` does. `validateStoredSchema` accepts the v1–v3 shapes;
  restoring an older IndexedDB snapshot yields NULL (all beans active). No record
  is rewritten. OPFS/WAL names, IndexedDB names, snapshot/backend keys, the
  ownership lock and the origin are unchanged. Older builds already refuse an
  unknown stored schema without touching data; downgrade is unsupported.
- Backup format 5 / data schema 3 appends `beans.archived_at`
  (`timestamp_us_utc`, nullable, no unit) after `photo_webp`. Formats 1–4 stay
  readable; older CoffeeOS readers reject format 5, as with format 4. Add a
  separate `docs/fixtures/example-v5.coffeeos` containing an archived bean.
- Merge rule: an import without the column (formats 1–4, historical CSV/Parquet)
  keeps each existing bean's local archived state, and new beans arrive active.
  An import with the column applies its value, including NULL, like any field.
- Separate-table exports gain `archived_at`; the combined file gains
  `bean_archived_at`. Both are optional on historical import.
- Drive fingerprints: the v1/v2 content hashes stay unchanged while no bean is
  archived, so upgrading alone creates no new Drive backup. Once any bean is
  archived, `coffeeos-content-v3` (including `archived_at`) is published under
  the additive `contentSha256V3` property.
- Naming: "archive" already means a `.coffeeos` backup file in code and docs
  (e.g. `archiveDifference`). Use "archived beans" and `archived_at`; never the
  bare word for this feature in backup code or documentation.

### Tasks

1. [x] Schema v4 migration with its recovery snapshot; accept older stored
   shapes; add `Bean.archived_at`.
2. [x] Database API: `setBeanArchived(id, archived, original)` with the edit
   conflict check, updating only `archived_at`. Exclude archived beans from the
   brew feed query, filter and picker; keep Bean Manager history and counts.
3. [x] Bean Manager: Archived toggle and counts, exclusive views, archived fill,
   two-action right swipe (make the reveal width a per-row option; session rows
   keep 96px), three-action ••• menu, status messages and error handling.
4. [x] Brew Controller: hide archived sessions, active-only filter/picker,
   all-archived empty state.
5. [x] Backups: format 5/schema 3 contract, merge rule, CSV/combined columns,
   Drive v3 hash, v5 fixture, `docs/backup-format.md`.
6. [x] Maintained regressions: archive/unarchive UI checks in the registered
   harness; backup, import and merge checks; populated previous-build OPFS and
   IndexedDB upgrades from the pre-Stage-72 commit; `test:inventory`.
7. [x] Update the README Bean Manager section and record verification here.

### Acceptance Criteria (Stage 72 Gate)

- Archive/Unarchive work from swipe and the ••• menu. Counts, exclusive views
  and the Filter-style active toggle behave as above. The archived fill is
  visible but subtle in Safari at 320px, 393px and desktop widths, and the
  two-action reveal causes no horizontal overflow at 320px.
- Archived beans' sessions are absent from the feed, its count, the filter and
  the picker; they appear in that bean's expanded history and return unchanged
  after Unarchive. Editing keeps archived state; deletion is unchanged.
- Archiving changes only `archived_at`. Every other bean/session value, ID,
  relationship, photo and binary64 value is exact (CSV comparison before and
  after archive plus unarchive).
- Populated previous-build OPFS (Firefox) and IndexedDB (Safari) collections
  upgrade in the same profile and origin: all records survive, all beans are
  active, `schema-v3-before-archive` is retained and reload is stable. Injected
  ALTER/snapshot failures preserve data with a recoverable error.
- Formats 1–4 and historical CSV/Parquet still import; merges without the column
  keep local archived state; format 5 round-trips locally and through Drive;
  collections with nothing archived keep their v1/v2 content hash.
- Build, inventory and focused Safari checks pass. The full suite is handed to
  the test runner; physical iOS swipe feel and deployment remain separate gates.

### Design decisions (confirmed by the user, 2026-11-29)

1. Store a nullable `archived_at` timestamp rather than a boolean.
2. The Archived view heading reads `Archived beans (M)`.
3. The `Archived (M)` toggle is always shown, including at `(0)`.
4. Right swipe: Edit at the edge and Archive beside it, 96px each (192px reveal).

### Verification — 2026-11-29

- Planning: `TESTS.md` was empty and `REVIEW.md` contained no findings; both are
  unchanged. Implementer self-check only, not independent review sign-off.
- Implemented `archived_at` (schema v4, `schema-v3-before-archive`),
  `setBeanArchived`, the feed's `excludeArchived` option, backup format 5 /
  schema 3, the archived-state merge rule, `bean_archived_at`, content hash v3
  with `contentSha256V3`, the Bean Manager Archived view/actions and the Brew
  Controller exclusions. A tracked `docs/fixtures/example-v5.coffeeos` was
  promoted from a passing browser run; formats 1 and 4 examples are unchanged.
- Maintained coverage: new `tests/bean-archive-checks.mjs` in `review-<browser>`
  (swipe/menu archive and unarchive, counts, exclusive views, Filter-style
  toggle, archived fill, history, edit keeps state, add from Archived, feed/
  filter/picker exclusion, 320px/393px Safari geometry, exact records and CSV).
  `backup-checks.mjs` covers the format 5 manifest/column, invalid version and
  mislabelled-schema archives, CSV and format 4 merges keeping local archived
  state, and format 4 replacement. PyArrow checks both tracked examples plus an
  out-of-range `archived_at` archive. `bean-upgrade.mjs` checks active upgraded
  beans, the recovery copy's content hash, archive/unarchive across reloads and,
  for the `recent` baseline, injected copy (both backends) and post-ALTER (OPFS)
  failures reopening in the previous build. Format 4 assertions in the photo,
  offline, legacy-text, Drive and remediation checks now expect format 5, and
  swipe checks expect the 192px bean reveal.
- Passed: `uv run npm run build`, `test:inventory`, `test:harness` (11/11),
  `git diff --check`, `python-fixture`, and Safari `backups`, `python-roundtrip`,
  `upgrade-legacy`, `upgrade-jpeg`, `upgrade-recent`, `photos`, `drive` and
  `offline`; Firefox `backups`, `python-roundtrip`, `upgrade-legacy`,
  `upgrade-jpeg`, `upgrade-recent` (OPFS copy and ALTER faults) and
  `motion-firefox` (swipe checks with the 192px bounds). Evidence:
  `.cache/test-runs/2026-11-29T08-42-43.792Z-49672`, `…08-45-53.633Z-51884`,
  `…08-53-36.625Z-56839` and `…08-54-30.624Z-57737`.
- `review-safari` was blocked: the Mac's screen was locked with the display
  asleep, so the existing swipe check's `showWindow` timed out waiting for a
  visible window before any swipe assertion. The new archive check was then run
  alone through `withCurrentBuild` (a one-off runner; maintained registration is
  `review-browser.mjs`) and passed in Safari/IndexedDB with geometry and in
  headless Firefox/OPFS. Safari's swipe and trusted-pointer checks with the new
  192px reveal remain unverified; Firefox's passed in `review-firefox` before it
  stopped.
- `review-firefox` stops in the unchanged `session-filter-checks.mjs`: the
  Firefox BiDi adapter has no `/element` route for its native click (since
  `7e96ff7`). This predates Stage 72 and is not fixed here.
- `db-safari` fails `brew-editor-checks.mjs:82` (measurements 293.6px vs Save
  307.2px at 320×568) identically on an unchanged `HEAD` worktree: with no
  `AppleShowScrollBars` preference and a mouse connected, macOS shows classic
  scrollbars. It is environmental and unrelated to this change.
- Unverified: full suite (test-runner handoff), physical iPhone/iPad swipe feel
  and Home Screen lifecycle, live Google Drive and the deployed host.

### Review remediation — REV-20261129-01 (2026-11-29)

Independent review of `4de96ea` ([REVIEW.md](REVIEW.md)) requested changes.
Causes and corrected requirements:

1. **F1 (P1), failed direct upgrade locked out the older release.** Each additive
   column committed in its own transaction after its own recovery copy, so a
   failed archive copy or ALTER left an already committed `photo_webp` that the
   pre-WebP release rejects. Requirement: store every pending recovery copy before
   the first ALTER, then add all missing bean columns in one transaction. A failed
   copy or ALTER leaves the entry schema openable by the release upgraded from.
2. **F2 (P2), a draft could save against a bean archived while open.** The insert
   only required the bean to exist, and returning to the tab revalidated the
   picker only after the feed read. Requirement: new sessions (and sessions moved
   to another bean) reject an archived bean inside the serialized write with
   `ArchivedBeanError`, keeping the draft. A visible draft's picker revalidation
   starts first and locks Save synchronously; an expired selection is cleared
   with an explanation.
3. **F3 (P2), archive bypassed the stale-record check.** Archive and Unarchive pass
   the rendered bean as the original. A conflict refreshes the list, keeps the
   archived state unchanged and shows the message on the current card.
4. **F4 (P2), the recent baseline became schema v4.** `HEAD` now contains the
   archive schema. A pinned `upgrade-archive-<browser>` baseline at `1c1bfcc`
   covers v3→v4; the archive faults run for every pre-archive baseline, and a
   previous build that already has `archived_at` must create no archive copy.
5. **F5 (P3), archived order used millisecond strings.** The Archived view now
   uses SQL order on the stored timestamp. An unqualified `ORDER BY archived_at`
   bound to the millisecond display alias of the same name, so the column is
   qualified as `beans.archived_at`.

Acceptance: each finding's reviewer criterion passes in maintained checks:
direct v2→v4 OPFS copy and ALTER faults reopen in `3046c70`; a held picker/feed
read keeps the session count unchanged and allows another active bean; a stale
renamed card leaves its state intact and shows the current name; a clean
checkout's `upgrade-archive` seeds v3 and verifies its recovery; imported
`.123100`/`.123900` archive times display B, A.

Verification — 2026-11-29 (implementer self-check; independent recheck pending):

- An in-memory probe on the pinned DuckDB-Wasm 1.33.1-dev57.0 confirmed that
  adding all three bean columns in one transaction rolls back to the v1 shape with
  rows unchanged, and commits with microseconds, foreign keys and updates intact.
- `uv run npm run build`, `test:inventory`, `test:harness` (11/11, including the
  new `upgrade-archive` registration) and `git diff --check` passed.
- Passed in `.cache/test-runs/2026-11-29T10-06-15.300Z-65490`: Safari `photos`,
  `backups`, `offline`, `upgrade-legacy`, `upgrade-jpeg`, `upgrade-archive`,
  `upgrade-recent`; Firefox `upgrade-jpeg` (the reviewer's direct v2→v4 OPFS copy
  and ALTER faults reopening in `3046c70`), `upgrade-archive`, `upgrade-recent`.
  `upgrade-legacy-firefox` first failed because a photo ALTER fault (now after all
  copies) pre-stored the archive copy, so the archive copy fault could not
  trigger; faults now run copies first, then ALTERs. Rerun
  `…2026-11-29T10-14-10.418Z-67826`: `upgrade-legacy` passed in both browsers.
- `review-safari` passed its synthetic bean swipes (192px settle and overscroll)
  but stopped at the trusted native-pointer step: no native event reached Safari
  while the user was working in another app (`document.hasFocus()` false). The
  remaining review checks then ran through a one-off `withCurrentBuild` runner:
  the archive check (with F2/F3/F5 regressions and 320/393px geometry) passed in
  Safari; every later check passed in headless Firefox/OPFS except the known
  `session-filter` adapter gap. Safari's trusted-pointer swipe remains unverified.
- Not changed here and recorded for the reviewer: a JPEG conversion failure after
  the schema commit (Stage 54 behavior) still leaves a pre-WebP release unable to
  open the upgraded schema; `ORDER BY created_at` likewise binds to its
  millisecond alias, so sub-millisecond creation ties fall back to `id`.

## Stage 73: Faster First Launch and Smaller App Updates

- [x] **Status:** Complete locally 2026-12-30; focused Firefox and Safari checks passed.
  Independent review, the full suite, physical devices and deployment remain.

### Goal

Shorten the wait before CoffeeOS first opens and stop updates from downloading
files that did not change, while keeping Stage 52's verified, complete offline shell.

### Cause

On a host without isolation headers the first launch opens only after the offline
worker has installed. That worker downloaded every build file one at a time,
including DuckDB's MVP engine, which no browser that selects EH ever loads. Each
deployment repeated the whole download. A 60-second limit per file also made the
engine impossible to finish below roughly 1.1-1.3 Mbps, and each failure deleted
all progress. The app then opened without isolation and recorded the IndexedDB
backend for that collection permanently.

### Tasks

1. [x] Tag both DuckDB engines in the build manifest, and fail the build unless each
   has its three files. The worker prepares only the engine DuckDB's own feature
   probe selects; the other stays available online, checked by hash.
2. [x] Reuse files from this scope's saved shells when their bytes match the new
   build's SHA-256; download the rest.
3. [x] Download up to four files at once, largest first.
4. [x] Limit silence (60 s without data), not total download time. Keep verified files
   of a failed candidate for the next attempt, without second copies of files another
   shell holds. Full storage still releases the whole candidate.
5. [x] Add maintained regressions and update user and test guidance.

This changes one Stage 52 detail: a failed candidate may keep its verified files.
It has no ready marker, cannot activate, and is removed when a later build activates.

### Acceptance Criteria (Stage 73 Gate)

- A first launch downloads one engine. The app opens offline afterwards with its
  records, on both storage backends.
- An update with an unchanged engine requests no engine file, including an update
  from the released `3aab895` worker. Records, backend and drafts are preserved.
- Missing, corrupt, interrupted, stalled or quota-failed downloads never mark or
  activate a partial shell, and leave the previous shell and records intact.
- A download that keeps delivering data is not cut off by total duration.
- A browser without Wasm exceptions still prepares a complete MVP shell.
- Storage names, schemas, backup formats, dependencies and origin are unchanged.

### Verification — 2026-12-30

- `uv run npm run build`, `test:inventory` and `test:harness` (11/11) passed.
  `tests/offline-worker.test.mjs` passed 9/9, including a check that the engine probe
  equals the installed DuckDB runtime's.
- Headless Firefox/OPFS `offline-firefox` and `isolation-firefox` passed in
  `.cache/test-runs/2026-12-30T11-45-34.146Z-74186`.
- Before/after timing in headless Firefox on an Apple M2, against a local server with
  gzip, no isolation headers and simulated limits. Time until the brew list shows:
  22.1 s to 9.4-9.7 s at 10 Mbps/80 ms, and 6.5-7.6 s to 3.1-3.7 s at 50 Mbps/40 ms.
  First download: 19.7 MB to 9.6 MB. Update after an HTML-only change: 19.6 MB to
  0.02 MB. These are one to three runs per setting, not device benchmarks.
- Safari 27.3.1: `server-contracts` and `isolation-safari` passed in
  `.cache/test-runs/2026-12-30T11-47-21.447Z-75335`. `offline-safari` failed there
  before serving the candidate: it expected IndexedDB, but Safari now selected OPFS.
  Safari 27.3.1 was installed on 2026-12-23; the last passing run (2026-11-29)
  preceded it. The suite now moves its empty first-use collection to IndexedDB, and
  the new `offline-opfs-safari` covers OPFS. Both passed in
  `.cache/test-runs/2026-12-30T11-48-59.650Z-76821`; `offline-firefox` passed again in
  `.cache/test-runs/2026-12-30T11-48-24.933Z-76363`.
- Not changed: `tests/current-build-browser.mjs` and `tests/bean-upgrade.mjs` still
  assume Safari selects IndexedDB, so their Safari suites are expected to fail on
  27.3.1. They were not run here.
- Unverified: physical iPhone/iPad, Home Screen, actual slow or full devices, Safari
  timing and the deployed host. The MVP selection is covered in Node only. A first
  install that fails outright still opens on IndexedDB and stays there, as before.

## Stage 74: Repair UI Findings from REV-20261230-03

- [ ] **Status:** Implemented 2026-12-30; awaiting independent recheck and
  Safari verification.

### Goal

Fix the seven UI findings of review REV-20261230-03 without changing storage,
formats or stored records. The fixes belong to Stages 3, 4, 15, 21, 32 and 72.

### Tasks

1. [x] **F1 (P2), wrong bean preselected.** Editing leaves only that session's bean
   in the picker until the list loads. Cancelling early, or after a failed load, made
   the next New Session select it on form reset. A new session always starts from
   the blank option.
2. [x] **F2 (P3), edit blocked by the user's own archive action.** An open edit of
   the archived/unarchived bean adopts the resulting record only when nothing but
   the archive state differs. Every other change remains an edit conflict.
3. [x] **F3 (P3), line breaks lost from names.** Compare an untouched name with the
   input's initial value and keep the original text.
4. [x] **F4 (P3), float error at chart boundaries.** Position and classify the
   extraction rounded to nine decimals; stored values keep full precision.
5. [x] **F5 (P3), hidden add form.** Opening the form from Brew Controller closes an
   inspected bean first.
6. [x] **F6 (P3), feedback and focus.** Announce a saved bean edit in the collection
   status, and keep focus on the edited session when the feed rows are replaced.
7. [x] **F7 (P3), draft discarded.** With entries in the editor, "Open Bean Manager"
   leaves the draft open; an empty new session still closes.
8. [x] Add `tests/ui-remediation-checks.mjs` to the registered review suite.

### Acceptance Criteria (Stage 74 Gate)

- With the picker read held or failed, cancelling an edit and starting a new session
  shows "Select a bean", and Save adds nothing until a bean is chosen.
- Archiving or unarchiving a bean under its open edit saves both changes; a rename
  made elsewhere still conflicts and is not overwritten.
- No-op and date-only edits keep an imported name with a line break exactly.
- 12.8/160/1.44 and 13.2/220/1.32 are Ideal; exact 14% and 26% plot; 22.01% stays
  Bitter and 26.01% stays off the chart.
- With every bean archived and one inspected, "Open Bean Manager" shows the form
  with Name focused. A draft with entries is still open on return and can be saved.
- A saved bean edit is announced outside the closed form; a saved session edit
  leaves focus on that session.
- Build, inventory and focused checks pass in Safari. Storage, startup, formats,
  dependencies, service worker and origin are unchanged.

### Verification — 2026-12-30 (implementer self-check)

- `uv run npm run build`, `test:inventory` and `test:harness` (11/11) passed.
- `tests/ui-remediation-checks.mjs` passed in headless Firefox/OPFS on the production
  `/CoffeeOS/` fixture. Undoing each fix in turn made it fail (nine runs, including
  a looser F2 rule that would overwrite a change made elsewhere).
- Harness run `2026-12-30T11-46-46.871Z-75063`: `db-firefox` and `photos-firefox` passed.
  `review-firefox` passed startup, bean, swipe, edit, delete and the new checks, then
  stopped in `session-filter` at the known missing `/element` adapter route.
- One-off runs covered what follows that stop: archive, backup, review remediation,
  history scale and worker recovery passed; `session-filter` passed with a scripted
  click in place of the native pointer.
- F7 was checked by archiving beans through the database and re-entering the tab, which
  runs the same refresh as an import; no import was timed against an open draft.
- After rebasing onto Stages 73 and 76, build, inventory, `test:harness` and the Node
  tests passed again, and `review-firefox` gave the same result.
- Not run: any Safari check, physical iOS touch/keyboard/VoiceOver, the full suite and
  upgrade suites (no storage, startup or format code changed).

## Stage 75: Storage Startup Recovery (REV-20261230-01)

- [x] **Status:** Implemented 2026-12-30; independent reviewer recheck pending.
  F4 needs a product decision and is not changed.

### Goal

Fix the confirmed storage findings of review REV-20261230-01 so an interrupted
upgrade, one undecodable photo or an interrupted first launch never locks a user
out of the app.

### Tasks

1. [x] **F1 (P1):** the pinned engine cannot replay a committed `ALTER TABLE` from the
   WAL while opening its main database. An OPFS upgrade closed or failed before its
   first checkpoint could never open again, in either release. Checkpoint directly
   after the ALTER commit. When opening an existing database fails on WAL replay,
   replay the same files through `ATTACH`, checkpoint, and open again.
2. [x] **F2 (P2):** a JPEG with valid markers that the browser cannot decode stopped
   every start and stored another full recovery copy each time. Keep such a photo's
   bytes with the existing notice and continue. Encoder failures still stop startup;
   retries reuse the recovery copy of an unchanged collection.
3. [x] **F3 (P2):** a first launch closed before its tables existed was treated as
   damaged saved storage forever. Resume first use only when the metadata store is
   entirely empty and the database is blank or holds no table. Create both tables in
   one transaction.
4. [x] **F5 (P3):** order beans by the stored creation time, not its millisecond alias.
5. [ ] **F4 (P3), product decision:** merging a pre-WebP backup stores its JPEG beside
   the current WebP photo, which stays the one shown. Existing checks assert that both
   are kept. Decide whether the backup's photo should replace the current one.

### Acceptance Criteria (Stage 75 Gate)

- v1, v2 and v3 OPFS upgrades interrupted after the ALTER commit reopen on the next
  start with exact records. Failed copies and ALTERs still leave the previous release
  working. A corrupt database is still refused with its bytes unchanged.
- One undecodable photo keeps its bytes and notice across reloads while readable
  photos convert; repeated failed attempts keep one recovery copy.
- Interrupted first launches resume empty. Blank files with any recorded metadata,
  or a database with any unexpected table, still refuse to open.
- Storage names, keys, lock, origin and backup formats are unchanged. The recovery
  info `content` and photo marker `unreadable` fields are optional and additive.

### Verification — 2026-12-30 (implementer self-check)

- Headless Firefox/OPFS on the unfixed source reproduced F1 (`upgrade-jpeg-firefox`),
  F2 and F3 (`photos-firefox`).
- With the fix, `photos-firefox` and `upgrade-{legacy,jpeg,archive,recent}-firefox`
  passed, as did the build and `test:inventory`.
- Node probes ran the real `src/db.ts` with the pinned browser worker over file-backed
  OPFS: every interruption point of the v2 (41) and v3 (30) upgrades reopened with
  exact sessions, against 8 and 4 lockouts before the fix.
- Known limit: a first launch killed inside DuckDB's initial header write (a 4096-byte
  file) is still refused, because it cannot be told apart from damage.
- Unverified: Safari (all suites; Stage 73 found that Safari 27.3.1 now selects OPFS), IndexedDB
  in a real browser for F2,
  physical iPhone/iPad, the MVP runtime and the deployed host.

## Stage 76: Reliable Drive Transfers and Connection State

- [x] **Status:** Complete locally 2026-12-30; focused Node and headless Firefox checks
  passed. Independent recheck, Safari, physical devices and live Google remain.

### Goal

Fix the confirmed Drive findings of review REV-20261230-02: F1, F5, F6 and F7.
F2, F3 and F4 concern the offline worker and are not part of this stage.

### Tasks

1. [x] F1: limit a Drive download by 60 seconds without data, not by total time, and
   name the failed step when a download stops early. Other requests keep their limit.
2. [x] F5: count upload retries per chunk without confirmed progress, not per upload.
3. [x] F6: clear an earlier reconnect error on the next Reconnect or on Cancel.
4. [x] F7: when another window changes the connection during a local restore, finish and
   report the restore, then drop the connection here without saving it again.
5. [x] Add maintained regressions and update the Drive guide.

### Acceptance Criteria (Stage 76 Gate)

- A download delivering data for five minutes returns exact bytes. One minute of silence
  stops it with a retryable message; cancelling still works.
- Separate losses across one upload finish with one upload session. A chunk that never
  progresses stops after three retries without starting a second archive.
- A successful reconnect or a cancelled transfer shows no earlier reconnect error.
- A disconnect in another window during a restore keeps the restored records and their
  result or warning, shows "Not connected" and leaves no saved credential.
- Storage names, schemas, backup formats, Drive metadata, scopes and dependencies are
  unchanged.

### Verification — 2026-12-30 (implementer self-check)

- Before the fixes, four of the five checks in `tests/drive-transfer.test.mjs` failed
  (the cancellation control passed), and `drive-firefox` and `authorization-firefox`
  failed at the new F7 and F6 assertions.
- After them, `node-tests`, `drive-helper`, `drive-firefox`, `authorization-firefox` and
  `diagnostics-firefox` passed on headless Firefox/OPFS with Google mocked, in this
  branch's `.cache/test-runs/2026-12-30T11-54-04.300Z-78810`. `npm run build`,
  `test:inventory` and `test:harness` (11/11) passed.
- No populated upgrade was run: storage, startup, formats and the worker are unchanged.
- Unverified: Safari/IndexedDB, physical devices, a real slow network and live Google,
  including an upload over 1 MiB. The full suite was not run.

## Stage 77: Overlapping Updates and Hard Reloads

- [x] **Status:** Complete locally 2026-12-30; focused Node and headless Firefox checks
  passed. Independent recheck, Safari and deployed-host checks remain.

### Goal

Fix the remaining findings of review REV-20261230-02 in the offline worker, F3 and F4,
without changing how Stage 73 prepares, reuses and retries files.

### Tasks

1. [x] F3: an activating update leaves other shells alone while a newer update is
   installing; that update prunes when it activates.
2. [x] F3: an install fails, and the browser can retry it, if its shell was removed before
   it finished. This also covers released workers, which still prune such shells.
3. [x] F4: a page that bypassed an active worker through a hard reload uses the existing
   bounded isolation reload. A pending reload never opens storage first.
4. [x] Add Node and browser regressions.

### Acceptance Criteria (Stage 77 Gate)

- Closing the last window while one update waits and a newer one downloads opens the
  waiting build, keeps the newer download, and later launches the newer build offline.
- An update whose shell disappeared never activates; the previous shell stays complete
  and a retry succeeds.
- A hard reload reloads once and opens the same records on the same backend. If isolation
  still fails, the page reports it and does not loop.
- Stage 73 behavior, records, storage names, formats, dependencies and origin are kept.

### Verification — 2026-12-30 (implementer self-check)

- Before the fixes, headless Firefox/OPFS `offline-firefox` failed at both new steps: the
  app never opened after a hard reload (`.cache/test-runs/2026-12-30T11-59-36.280Z-85085`),
  and with only F4 fixed the installing update's shell was gone
  (`…2026-12-30T12-03-46.797Z-89178`). Three new Node checks also failed.
- After them `offline-firefox` passed, including updates from the pre-offline build
  `6ec3ef8` and the released `3aab895` worker with populated records, and
  `tests/offline-worker.test.mjs` passed 13/13.
- `npm run build`, `test:inventory`, `test:harness` (11/11), `node-tests` and
  `isolation-firefox` passed.
- Unverified: Safari (its automation cannot request a hard reload, so only the overlapping
  update step would run there), physical devices and the deployed host. The full suite
  was not run.

## Stage 78: Let Agents Commit Finished Work and Record the December Reviews

- [x] **Status:** Completed 2026-12-30.

### Goal

Let agents commit their own finished work without a separate request, and keep the
three parallel reviews of 2026-12-30 and their fixes traceable.

### Tasks

1. [x] Add a Committing section for every role to `AGENTS.md`: own files only, staged by
   path, no push unless the user asks, and no implied sign-off.
2. [x] Archive REV-20261129-01 and add the REV-20261230-01, -02 and -03 reports under
   `docs/reviews/`.
3. [x] Replace `REVIEW.md` with the combined handoff and append the ledger events.

### Acceptance Criteria (Stage 78 Gate)

- Every role reads the commit rule before its own section in `AGENTS.md`.
- All 19 findings keep their original IDs, with a status, fix commit or open decision.
- The ledger claims no range coverage or sign-off for the snapshot audits.

### Verification — 2026-12-30

- `git diff --check`, the relative links in the changed review files and
  `npm run test:inventory` passed. No application or test code changed in this stage.
- `AGENTS_reviewer.md` and the test skill still contain their older no-commit wording;
  `AGENTS.md` states that its rule replaces it.
- REV-20261230-01-F4 remains open for a user decision. The fixes in Stages 73-77 still
  need an independent recheck and Safari verification (done in Stage 79, except the
  Safari items listed in `TESTS.md`).

## Stage 79: Keep Records When Safari Restores a Left Page

- [ ] **Status:** Implemented and independently reviewed 2026-12-30; the Safari items in
  `TESTS.md` are open.

### Goal

Opening CoffeeOS again after leaving it in the same Safari tab always works, and returning
with Back never overwrites records saved in the meantime. Safari tests cover both backends.

### Tasks

1. [x] Stop the database engine, or a startup still in progress, when a page enters the
   browser's page cache; reload saved storage when that page is restored.
2. [x] Add `tests/page-return-checks.mjs` for leaving while open and while starting.
3. [x] Run `review`, `photos` and `upgrade-*` in Safari on IndexedDB and OPFS, since Safari
   27.3 selects OPFS for new collections. Existing collections stay on IndexedDB.
4. [x] Repair checks that assumed IndexedDB, the pre-archive bean shape or exact timing.

### Acceptance Criteria (Stage 79 Gate)

- Leave, open again, add a record, go Back, add another: every record remains, on both backends.
- A page left during startup reloads on return instead of continuing with old data.
- Storage names, formats, schemas and backups are unchanged.

### Verification — 2026-12-30

- Safari 27.3.1 on a build of `3aab895`: OPFS failed to open in 9 of 10 loads, and IndexedDB
  lost a record after Back. At `c79bd75` neither happened.
- Safari/OPFS and Safari/IndexedDB `upgrade-legacy`, `-jpeg`, `-archive`, `-recent` and
  `photos` passed before this fix, including an upgrade closed before its checkpoint and an
  interrupted first launch on OPFS.
- `db-safari` and `diagnostics-safari` passed at `c79bd75`.
- At `2e626bd` in headless Firefox: `db-firefox`, `offline-firefox`
  (`2026-12-30T15-07-44.674Z-40358`), the page-return check, typecheck and
  `test:inventory` passed. Firefox does not restore pages here, so it only covers the flow.
- Behaviour change: returning with Back reloads the page, so an unsaved draft is lost.
- Unverified: the items in `TESTS.md`, physical iPhone/iPad and the deployed host.

## Stage 80: The Latest Edit Wins When Merging

- [x] **Status:** Completed 2026-12-30 and approved by two independent reviewers at
  `7ae5e1c`. Focused Safari suites passed at `ac68d71`; `TESTS.md` lists those not run.

### Goal

Importing a backup keeps the version of each bean and session that was edited last, or, if the
user chooses so, the backup's version. An import never hides a photo or silently brings back an
older one. Specification: [docs/tickets/latest-edit-wins.md](docs/tickets/latest-edit-wins.md).
Rule and format: [docs/backup-format.md](docs/backup-format.md#merge-rule).

### Tasks

1. [x] Schema v5: nullable `updated_at` in both tables, with `schema-v4-before-edit-time` and
   the combined, checkpointed ALTER of Stages 72 and 75.
2. [x] Set the edit time in the same statement as a user's change; always later than before.
3. [x] One merge definition (`planMerge`) for previews, their currency check, archives, CSV,
   Parquet, combined files and Drive.
4. [x] "Keep latest changes" and "Override with backup" in the review, in the Drive review and
   beside the older-files import, with counts that follow the choice.
5. [x] Backup format 6 / schema 4, CSV and combined columns, `coffeeos-content-v4`,
   `docs/fixtures/example-v6.coffeeos`.
6. [x] Regressions, the pinned `3aab895` baseline, and documentation.

### Acceptance Criteria (Stage 80 Gate)

The ticket's criteria 1–11. Maintained coverage:

| Criterion | Test |
| --- | --- |
| 1, 2, 3, 7, 9, 11 | `tests/merge-checks.mjs` (`merge-<browser>`) |
| 10 | `tests/merge-checks.mjs`: import review and Drive review, driven through the page |
| 4, 5 | `tests/bean-upgrade.mjs` (`upgrade-{legacy,jpeg,archive,edit-time,recent}-<browser>`) |
| 6 | `tests/bean-upgrade.mjs` and the fingerprint check in `tests/merge-checks.mjs` |
| 8 | `tests/suites.mjs`, `test:inventory` |

### Decisions within the ticket

- A known edit time counts as later than an unknown one, so a backup's known edit can remove a
  photo from a bean whose own edit time is unknown. The recovery copy still holds that photo.
- A backup photo that the browser cannot decode is not added to a bean without one. If the
  decoder itself fails, the import continues without that photo and says so. Only the photo
  the app would show counts; a JPEG behind a WebP is never used instead, even if the WebP is
  damaged.
- A bean here with a damaged photo has a photo, so an old backup does not replace it by default.
- Taking an edit time for an otherwise equal record also keeps a recovery copy first.
- An override keeps a recovery copy even if it only adds records.
- A file with neither photo column, from before photos, never changes a photo, not even with
  an override.
- The last valid time, the end of year 9999, is a cap. Without it such a record could no longer
  be restored from its backup. Accepted as a known limit.
- Converting old JPEG photos changed the Drive fingerprint before this stage. One new Drive
  backup after that conversion is accepted; criterion 6 covers adding edit times.
- Choosing other older files returns the choice to the default, because that is another import.
- A merge that only changes an edit time makes an open draft of that record stale.

### Verification — 2026-12-30 (implementer self-check; independent review pending)

Headless Firefox on macOS, Google mocked. Runs are under `.cache/test-runs/` in this worktree.

- Build, `test:inventory` and `test:harness` (11/11) passed.
- At `b79b510`, run `2026-12-30T16-00-39.290Z-70047`: `db`, `production`, `db-firefox-mvp`,
  `photos`, `merge`, `backups`, `python-roundtrip`, `drive`, `diagnostics`, `offline` and
  four of five `upgrade-*` suites passed. `upgrade-legacy` **failed**: the oldest release,
  `2ccf66c`, never finished starting when it was reopened after an injected failure. Three
  of four repeats failed the same way. In direct runs it hung 2 of 25 times on this branch
  and 1 of 15 times with the unchanged code and tests of `7f3878a`. In the hang that was
  followed up, one reload opened it. The test now reloads the previous build once. This was
  later seen with `3aab895` too, so it is not limited to the oldest release.
- At `2b84e39`, run `2026-12-30T16-25-41.968Z-82285`: `merge` and all five `upgrade-*` passed,
  without needing that reload.
- `review-firefox` **failed** at the known missing `/element` route in `session-filter`; every
  check before it passed (`2026-12-30T16-27-35.531Z-83658`). The checks after it passed in
  one-off runs on OPFS and IndexedDB. Session filtering itself was not run.
- One-off Firefox runs on IndexedDB passed: `merge` and the four pinned upgrade baselines.
- Node probe with real storage files: an upgrade from `2ccf66c` (59 points) and `3aab895` (34)
  stopped at every storage write or engine message reopened with every session intact.
- Nine deliberate faults in the merge code were each caught by `tests/merge-checks.mjs`.
- Found while testing: DuckDB-Wasm traps on more than about 1 MB of statement parameters. An
  edit now sends no unchanged photo, so beans with larger old photos can be edited; in
  `3aab895` they could not.
- Unverified: everything in Safari on both backends (`merge`, `upgrade-*`, `review`, `backups`,
  `drive`, `offline` and the look and touch behaviour of the choice), physical iPhone/iPad,
  live Google Drive and the deployed host.

### Review fixes — 2026-12-30 (REV-20261230-05 and -06; reviewer recheck pending)

Findings, commits and regressions are listed in [REVIEW.md](REVIEW.md).

- At `d54c2e6`, headless Firefox, run `2026-12-30T17-00-33.436Z-96381`: build, inventory,
  `test:harness` (11/11), `merge`, `backups`, `python-roundtrip`, `photos`, `db`, `drive`,
  `diagnostics` and all five `upgrade-*` suites passed. `upgrade-jpeg`, `-archive` and
  `-edit-time` each needed the one reload for the current build.
- `review-firefox` still **failed** only at the known `/element` route
  (`2026-12-30T17-04-05.645Z-97701`). The checks after it passed as one-offs on both backends.
- One-offs on IndexedDB: `merge` and the four pinned upgrade baselines passed; the `3046c70`
  build needed one reload.
- An earlier run at `ead43dd` failed `upgrade-jpeg`, `upgrade-archive` and IndexedDB `3046c70`
  on that stalled start, and `review` because an unchanged save no longer confirmed
  durability. The latter is fixed; the stalled start is an open item in `REVIEW.md`.
- The new checks fail without the fixes for 06-F1 and 05-F1. Disabling each of 11 import
  checks in turn was noticed by an invalid backup fixture made for it. A missing ID is also
  rejected by the duplicate check, so that fixture cannot tell the two apart.
- `production`, `db-firefox-mvp` and `offline` passed at `0b6995a`
  (`2026-12-30T17-16-40.865Z-1094`). Safari is unverified.

### Recheck fixes — 2026-12-30 (REV-20261230-06-F7 to F9; resolved)

- Headless Firefox at `4176d37`, run `2026-12-30T17-27-41.159Z-4247`: build, `merge`, `backups`,
  `python-roundtrip`, `drive`, and `upgrade-archive`, `-edit-time` and `-recent` passed.
  `upgrade-jpeg` was unstable. `upgrade-legacy` **failed**: the worker stalled during a start
  that should stop with an error, which the new rule did not cover yet.
- With that covered, at `b0cdfc4`, run `2026-12-30T17-36-04.973Z-7009`: four `upgrade-*` suites
  passed and `upgrade-legacy` was **unstable**, with one reload of the current build. No app
  code changed between the two runs.
- One-offs: `merge` on IndexedDB, the review checks after `session-filter` on both backends, and
  the four pinned upgrade baselines on IndexedDB passed.
- The new photo checks fail on the code before each fix. Two hangs injected into the current
  build after an interrupted upgrade, in WAL recovery and in the schema check, failed the suite.
- `test:inventory`, `test:harness` (11/11) and `tests/engine-stall.test.mjs` (4/4) passed.
- The logged stalls all had one worker that never loaded, before any storage or upgrade code
  ran. Their cause is still unknown. Safari is unverified.

## Stage 81: Keep the Upgrade Fixture’s Isolation Worker Stable

- [x] **Status:** Completed 2026-12-30 and approved by an independent reviewer at `76962df`.

### Goal

Prevent an incidental service worker replacement from interrupting DuckDB's Wasm download
while the upgrade suite alternates between historical and candidate app builds.

### Tasks

1. [x] Trace the worker, network body and controller changes through an actual Firefox stall.
2. [x] Version the isolation script separately from app selection in tests/fixture-server.mjs.
3. [x] Assert in tests/bean-upgrade.mjs that the intended upgrade changes the script and
   subsequent returns to the previous app preserve its bytes.

### Acceptance Criteria (Stage 81 Gate)

- Reproduce the interruption in Firefox and demonstrate the effect of immediate activation
  in a single page without storage, previous failures or WebDriver.
- The previous fixture fails the new assertion. The fixed fixture finishes both the normal
  and slowed trials without a stall. Preserve failure injection and unstable reporting.
- Check populated legacy upgrades on OPFS and IndexedDB, old backups, reloads and recovery.

### Verification notes (2026-12-30, implementer self-check)

- Headless Firefox 162.0, synthetic data. Original fixture versus fixed, normal speed
  1/160 stalls versus 0/160. Pausing the Wasm response for 1,250 ms after 512 KiB gave
  9/10 versus 0/10. Each of the nine controller changes coincided with AbortError.
  With a single page, immediate replacement aborted the transfer. A waiting update and
  an unchanged script both completed. Local traces and commands are in .cache/stall/report.md.
- The rollback assertion failed on the original server. The legacy 2ccf66c upgrade checks
  passed on both backends using prebuilt fixtures. The 3aab895 OPFS upgrade passed through
  the registered script. Build, test inventory and 15 engine-stall and harness checks passed.
- Test-only change. The production worker waits for open clients during normal updates.
  Safari, physical devices, the deployed host and the full suite were not checked here.
