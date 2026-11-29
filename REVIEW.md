# CoffeeOS review of the bean archive commit

## Scope

Independent review REV-20261129-01 by Codex (GPT-6), 2026-11-29, Europe/Zurich. I did not implement the change. The target was the single commit on `main` from `1c1bfccc2a8de4e7a49a9b9669e5dd0a8971df2e` (exclusive) through `4de96eae8b4f74c6e7664b0232caaa6581ac92db` (inclusive). Initial `git status --short` was empty.

Inspection is complete for the requested diff and its affected callers. It covered storage migration, archive writes, Bean Manager, Brew Controller, gestures, backup import/export and recovery, Drive fingerprinting, documentation, and the changed fixtures and harness. The disposition is **changes requested**. The 13 intervening commits between the ledger's legacy boundary and this review's base fall outside this request.

## Confirmed findings

All five findings are open and were introduced by the Stage 72 change. Locations refer to the reviewed commit.

### REV-20261129-01-F1 · P1 · A failed archive upgrade can prevent reopening a pre-WebP OPFS collection

**Static evidence.** Start with a populated schema-v2 OPFS database from the JPEG release `3046c70`. Startup adds `photo_webp` and commits it in its own transaction. It then attempts to store a second recovery snapshot for the archive migration. If IndexedDB has enough quota for the first copy but rejects the second, startup exits with the WebP column already committed. An archive ALTER failure has the same outcome because its rollback covers only the later transaction. The previous release calls its schema validator before opening the UI and rejects a beans table containing that extra column. The user loses access through the old release while the new release still needs the migration to succeed. The records remain present. [Migration order](src/db.ts#L396) · [Archive recovery write](src/db.ts#L410) · [Promised failure behavior](docs/backup-format.md#L395)

The old reader can be inspected with `git show 3046c70:src/db.ts` at lines 144–151 and 331–332. As an acceptance criterion, fail the archive copy and archive ALTER separately during a direct v2-to-v4 OPFS upgrade, then reopen the same database in the v2 release and read the original beans and sessions. Preserve the entry schema on failure by coordinating recovery writes and the pending schema changes before committing them.

### REV-20261129-01-F2 · P2 · A new brew draft can save against a bean archived while the draft was open

**Static evidence.** In New Session, select bean A. Switch to Bean Manager, archive A, then return to Brew Controller. Switching tabs preserves the draft. On return, the panel becomes visible immediately and its refresh waits for the feed query before disabling Save and refreshing the picker. During that wait, the form still contains A and passes validation. Pressing Save captures A's ID. The queued insert checks the foreign key, which an archived bean still satisfies. The app reports “Session saved.” The refreshed feed excludes that session, so the new brew is visible only in A's archived history. A slow feed read makes the interaction window longer. [Tab activation](src/main.ts#L134) · [Refresh and picker sequence](src/views/brewController.ts#L308) · [Insert](src/db.ts#L706)

Validate the selected bean's active state inside the serialized new-session write and preserve the draft if its selection has expired. Disable submission as soon as a visible draft needs revalidation. Holding the feed read pending and pressing Save after archiving A must leave the session count unchanged and allow selection of another active bean.

### REV-20261129-01-F3 · P2 · Archive and Unarchive bypass the stale-record check

**Static evidence.** Open a bean's actions, switch to IO, and merge a backup that changes that bean's name under the same ID. IO refreshes only visible collection panels. Return to Bean Manager and use the still-visible archive action before its asynchronous refresh replaces the card. The old card stays interactive during the read. Its handler passes only the ID and desired state to `setBeanArchived`. The database checks the row version only when it receives the original bean, so it archives the updated record and announces the old name. The inverse action has the same problem. [Visibility and refresh](src/main.ts#L130) · [Archive handler](src/views/beanManager.ts#L442) · [Conflict guard](src/db.ts#L646)

Pass the rendered bean as the original, handle the conflict at the card and refresh it so the user can review the current record. With a renamed bean and a pending list refresh, using the stale action must leave its archive state intact and show the current name before retry.

### REV-20261129-01-F4 · P2 · The registered recent-upgrade fixture now compares schema v4 with itself

**Static evidence.** The registered recent baseline selects `HEAD`, and the fixture archives that ref to build the previous application. In a clean checkout of this commit both builds therefore create `archived_at` from first use. The archive fault loop skips that baseline, and startup never creates `schema-v3-before-archive`. The newly added assertion nevertheless reads that key and compares its missing value (`null`) to a populated collection's hash. This breaks the registered recent-upgrade path after commit and removes its intended coverage of a v3 user upgrading. [Baseline](tests/suites.mjs#L34) · [Build selection](tests/prepare-bean-upgrade.mjs#L9) · [Fault guard](tests/bean-upgrade.mjs#L96) · [Assertion](tests/bean-upgrade.mjs#L155)

Pin the pre-archive fixture to `1c1bfccc2a8de4e7a49a9b9669e5dd0a8971df2e` or another explicit schema-v3 release. The registered check on a clean checkout must seed a bean without the archive column, exercise the migration and compare the saved recovery to that seed.

### REV-20261129-01-F5 · P3 · Imported archive timestamps within one millisecond can sort backwards

The format accepts microsecond timestamps. The bean query converts them to strings with DuckDB's millisecond directive `%g`, and the Archived view sorts those strings. When two distinct values collapse to the same string, the stable sort retains the creation order from `getBeans()`. [Projection](src/db.ts#L35) · [Initial ordering](src/db.ts#L598) · [Archive ordering](src/views/beanManager.ts#L463)

**Observed result.** A read-only query against the repository's pinned DuckDB-Wasm used beans A and B, with A created later. Their archive times on the same date were `00:00:00.123100` and `00:00:00.123900`, respectively. The production projection yielded `00:00:00.123Z` for both. Applying the production comparator returned A, B. B was archived later and should appear first. The stored/exported timestamps retain their precision. Order by the full database timestamp or carry a full-precision sort value to the view. Importing these two beans must display B, A.

## Investigations and limitations

The import path retains the distinction between absent and explicitly null archive columns. The hash path reads the captured Parquet timestamps at microsecond precision. A separate in-memory SQL probe checked the earlier bean-deletion table rename followed by the archive ALTER, which succeeded on the pinned engine.

The application concurrency and migration findings use static control-flow evidence. No browser, physical device, live Drive service or deployment was exercised. The previous report was an unstarted template and TESTS.md was empty. The legacy handover records earlier Safari automation investigations and their remaining evidence gaps. [Historical handover](docs/remediation-handover-2026-10-28.md)

## Checks and evidence

- `git merge-base --is-ancestor HEAD^ HEAD`, `git log --format=%H HEAD^..HEAD` and `git diff --check HEAD^ HEAD` confirmed a one-commit range and clean diff.
- `UV_CACHE_DIR=.cache/uv uv run npm run typecheck` passed on macOS 26.7.3 with the existing project environment.
- Two small `uv run node` SQL probes used the installed DuckDB-Wasm MVP build in memory. One compared `strftime(archived_at, '%Y-%m-%dT%H:%M:%S.%gZ')` with `strftime(archived_at, '%f')` for the two F5 rows. The other ran the bean-deletion table swap followed by `ALTER TABLE beans ADD COLUMN archived_at TIMESTAMP`.
- No project tests ran, in keeping with the request. The closing SHA and diff check against the working tree confirmed the reviewed sources matched the pinned commit.

## Implementer handoff

Address the direct-upgrade failure first. F2 and F3 each need a guard at the database write using the draft or card the user acted on. F4 and F5 have independent acceptance cases above. No application or test files were edited during review.

### Implementer handoff — 2026-11-29 (Claude Code, implementer self-check)

All five findings are **implemented; awaiting reviewer recheck**. Fixes are
uncommitted working-tree changes on `main` atop `4de96ea`: `src/db.ts`,
`src/views/beanManager.ts`, `src/views/brewController.ts`, `tests/bean-upgrade.mjs`,
`tests/bean-archive-checks.mjs`, `tests/suites.mjs`, `tests/harness.test.mjs`,
`docs/backup-format.md`, `tests/UPGRADES.md`, `tests/README.md` and `PLAN.md`
(Stage 72, *Review remediation*). Original findings and evidence above are unchanged.

- **REV-20261129-01-F1** ([src/db.ts](src/db.ts)) — Startup now stores every
  pending recovery copy (`schema-v2-before-webp`, `schema-v3-before-archive`)
  before the first ALTER, then adds all missing bean columns in one transaction.
  A pinned-engine probe confirmed one-transaction rollback to the v1 shape.
  Coverage: `bean-upgrade.mjs` injects archive copy and (OPFS) post-ALTER faults
  for every pre-archive baseline, ordering both copy faults before both ALTER
  faults, and reopens the previous build with exact records. Results:
  `upgrade-jpeg-firefox` (direct v2→v4 OPFS, reopening in `3046c70`) and
  `upgrade-legacy`/`-jpeg`/`-archive` in Safari and Firefox passed.
- **REV-20261129-01-F2** ([src/db.ts](src/db.ts),
  [brewController.ts](src/views/brewController.ts)) — `addBrewSession`, and an
  `updateBrewSession` that moves to another bean, throw `ArchivedBeanError` for an
  archived bean inside the serialized write. A visible draft starts picker
  revalidation first, which locks Save synchronously; an expired selection is
  cleared with an explanation and the draft kept. Coverage:
  `bean-archive-checks.mjs` holds the picker and feed reads after archiving the
  selected bean: Save is locked, submission saves nothing, and another active bean
  saves the kept draft. A stale in-flight submit and a direct `addBrewSession` are
  rejected. Passed in Safari and headless Firefox via a one-off `withCurrentBuild` run.
- **REV-20261129-01-F3** ([beanManager.ts](src/views/beanManager.ts)) — Archive
  and Unarchive pass the rendered bean as the original. A conflict refreshes the
  list, leaves the state unchanged and shows the message on the current card.
  Coverage: a bean renamed underneath a stale card is not archived, shows its
  current name and conflict message, and archives on retry with the current
  name. Passed in Safari and Firefox (same runs).
- **REV-20261129-01-F4** ([tests/suites.mjs](tests/suites.mjs)) — Added
  `upgrade-archive-<browser>` pinned to `1c1bfcc` (schema v3). `recent` stays
  `HEAD` and now asserts no archive copy when the previous build already has
  `archived_at`. Results: `upgrade-archive` passed in both browsers;
  `upgrade-recent` (HEAD `4de96ea`) passed in both; `test:harness` 11/11.
- **REV-20261129-01-F5** ([src/db.ts](src/db.ts)) — The Archived view uses SQL
  order on the stored timestamp. The first attempt still bound
  `ORDER BY archived_at` to the millisecond display alias; the regression caught
  it and the column is now qualified as `beans.archived_at`. Coverage: imported
  `.123100`/`.123900` archive times display B, A. Passed in Safari and Firefox.

Remaining gaps: `review-safari` stopped at its unchanged trusted native-pointer
step because Safari was not frontmost while the user worked; Safari's
trusted-pointer swipe is unverified for this fix. The one-off runner is not
maintained coverage; the checks are registered in `review-browser.mjs`.
`review-firefox` still stops at the pre-existing `session-filter` `/element`
adapter gap. Not addressed (pre-existing, for reviewer assessment): a JPEG
conversion failure after the schema commit (Stage 54) leaves a pre-WebP release
unable to open the upgraded schema, and `ORDER BY created_at` binds to its
millisecond alias. Evidence: `.cache/test-runs/2026-11-29T10-06-15.300Z-65490`,
`…2026-11-29T10-14-10.418Z-67826` and [PLAN.md](PLAN.md) Stage 72.

## Reviewer recheck and sign-off

Independent sign-off is withheld at `4de96eae8b4f74c6e7664b0232caaa6581ac92db` pending the open findings. [Review ledger](REVIEW_LEDGER.md)
