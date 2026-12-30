# CoffeeOS review handoff: REV-20261230-01, -02 and -03

## Scope

Three parallel snapshot audits on 2026-12-30 (Europe/Zurich) of the implementation at
`3aab8951389db09f99f15ef59760f37aae226622` on `main`, clean at the start. Each reviewer
(Claude, Opus 5.6) had written none of the reviewed code. The full reports, with
triggers, evidence and acceptance criteria, are the source for every finding below.

| Review | Scope | Disposition at `3aab895` |
| --- | --- | --- |
| [REV-20261230-01](docs/reviews/REV-20261230-01.md) | Storage, startup, migrations, backups, import/export | Changes requested, 5 findings |
| [REV-20261230-02](docs/reviews/REV-20261230-02.md) | Drive, authorization, offline/updates, build, deployment, harness | Changes requested, 7 findings |
| [REV-20261230-03](docs/reviews/REV-20261230-03.md) | Bean Manager, Brew Controller, chart, gestures, UI state | Changes requested, 7 findings |

These audits do not extend the ledger's contiguous range coverage. The previous report
is archived as [REV-20261129-01](docs/reviews/REV-20261129-01.md).

## Confirmed findings

"Implemented" means **implemented; awaiting reviewer recheck**.

| Finding | Priority | Defect | Status |
| --- | --- | --- | --- |
| REV-20261230-01-F1 | P1 | An upgrade interrupted before its checkpoint leaves the OPFS collection unopenable | Implemented, `fe9226e` |
| REV-20261230-01-F2 | P2 | One undecodable JPEG blocks every start and adds a recovery copy each time | Implemented, `fe9226e` |
| REV-20261230-01-F3 | P2 | Closing the tab during the first launch can lock a new user out | Implemented, `fe9226e` |
| REV-20261230-01-F4 | P3 | Merging a pre-WebP backup stores its photo where the app never shows it | Implemented, Stage 80 |
| REV-20261230-01-F5 | P3 | Beans created within one millisecond sort by ID | Implemented, `fe9226e` |
| REV-20261230-02-F1 | P2 | Drive backups that take over 60 s to download can never be restored | Implemented, `0f4ed69` |
| REV-20261230-02-F2 | P2 | Offline installs and updates fail on slow connections | Implemented, `4b9a198` |
| REV-20261230-02-F3 | P3 | Activating a waiting update deletes a newer update's cache | Implemented, `2ec7262` |
| REV-20261230-02-F4 | P3 | A hard reload leaves the app waiting at startup | Implemented, `2ec7262` |
| REV-20261230-02-F5 | P3 | Two brief network failures abort a whole Drive upload | Implemented, `0f4ed69` |
| REV-20261230-02-F6 | P3 | A reconnect error stays after the transfer succeeds | Implemented, `0f4ed69` |
| REV-20261230-02-F7 | P3 | Disconnecting in another window is ignored during a restore | Implemented, `0f4ed69` |
| REV-20261230-03-F1 | P2 | New Session can silently preselect the bean of a cancelled edit | Implemented, `29742bb` |
| REV-20261230-03-F2 | P3 | Archiving a bean while editing it makes the edit impossible to save | Implemented, `29742bb` |
| REV-20261230-03-F3 | P3 | Saving a bean edit removes line breaks from an imported name | Implemented, `29742bb` |
| REV-20261230-03-F4 | P3 | Brews exactly on a chart boundary can get the wrong label | Implemented, `29742bb` |
| REV-20261230-03-F5 | P3 | "Open Bean Manager" can lead to an invisible add form | Implemented, `29742bb` |
| REV-20261230-03-F6 | P3 | Saving an edit shows no confirmation or drops focus | Implemented, `29742bb` |
| REV-20261230-03-F7 | P3 | The "all beans archived" prompt discards the draft it says is kept | Implemented, `29742bb` |

**Decision for REV-20261230-01-F4** (user, 2026-12-30): the version edited last wins, and
the user can choose to let the backup win instead. See the ticket
[latest-edit-wins](docs/tickets/latest-edit-wins.md).

## Investigations and limitations

- Unproven: `redirect: 'error'` with Google's 308 responses may break Drive uploads over
  1 MiB in some browsers. Needs one live upload over 1 MiB in Safari.
- Unproven: deleting a session may scroll the feed to the top. Needs a Safari check with
  40 or more sessions. The reports list the remaining, smaller leads.
- Known limit: a first launch killed inside DuckDB's initial header write (a 4,096-byte
  file) is still refused, because it cannot be told apart from damage.
- Explained and fixed in Stage 81 (see the end of this file): in the Firefox upgrade tests, a start that follows several failed ones sometimes stops
  at "Loading the database worker and Wasm". Seen in `2ccf66c`, `3aab895`, the unchanged
  `7f3878a` suite and the current build. After 120 s the app shows its reload message, and a
  reload opened every record. That code is unchanged since `7f3878a`.
  The upgrade suites now report such a run as unstable and log its state before the reload.
- Open, older than this change: a newly typed measurement with 16 or 17 digits can be stored
  one unit off in its last digit, because the engine can bind it that way. A correction that
  small can also be lost. Unchanged values are not affected.
- The audits used Node probes and code traces only, without a browser. The main checkout
  changed at 12:44 through another session; REV-20261230-02 reran every probe at the
  pinned commit.

## Checks and evidence

Typecheck passed in all three reviews, and `test:inventory` in REV-20261230-02. Probes
and logs are kept locally under `.cache/reviews/<review-id>/`; the reports quote their
commands and output.

## Implementer handoff

### 2026-12-30 (Claude Opus 5.6, implementer self-check)

At the user's request each reviewer fixed its own findings, so none of this is
independently signed off. Requirements and focused results are in [PLAN.md](PLAN.md).

- **REV-20261230-01** (Stage 75): [src/db.ts](src/db.ts), [src/photos.ts](src/photos.ts).
  Coverage: `tests/bean-upgrade.mjs` closes the tab before the checkpoint for the v1, v2
  and v3 baselines; `tests/storage-recovery-checks.mjs` covers F2, F3 and F5.
- **REV-20261230-02-F1, F5, F6, F7** (Stage 76): [src/drive.ts](src/drive.ts),
  [src/views/driveView.ts](src/views/driveView.ts). Coverage:
  `tests/drive-transfer.test.mjs`, `tests/drive-authorization.mjs`,
  `tests/drive-recovery-view-checks.mjs`.
- **REV-20261230-02-F2** (Stage 73, a separate session) and **F3, F4** (Stage 77):
  [public/coi-serviceworker.js](public/coi-serviceworker.js). Coverage:
  `tests/offline-worker.test.mjs`, `tests/offline-browser.mjs`; the hard-reload browser
  step runs in Firefox only.
- **REV-20261230-03** (Stage 74): [src/views/beanManager.ts](src/views/beanManager.ts),
  [src/views/brewController.ts](src/views/brewController.ts),
  [src/views/brewingChart.ts](src/views/brewingChart.ts). Coverage:
  `tests/ui-remediation-checks.mjs`, run by `review-<browser>`. Not tested: Save pressed
  while an archive is still being written (F2), and a real import finishing under an open
  draft (F7).

Combined result on merged `fe9226e` (headless Firefox/OPFS, macOS, Google mocked):

- Build, Node tests and the `photos`, `drive`, `authorization`, `diagnostics`,
  `isolation` and `offline` Firefox suites passed. Run
  `2026-12-30T12-15-43.905Z-98862` in the UI worktree.
- `review-firefox` **failed** at the known missing `/element` route in
  `session-filter`; every check before it passed. The same run reported one harness
  cleanup error, `kill EPERM`, also seen in earlier runs; no process was left behind.
- The checks after that stop passed in one-off runs. Session filtering used a scripted
  click instead of a native pointer.
- The `upgrade-*`, `db` and `db-firefox-mvp` Firefox suites passed at the same commit in
  the storage worktree, run `2026-12-30T12-12-13.819Z-96171`.

### 2026-12-30, Safari page cache (Claude Opus 5.6, implementer self-check)

A Safari test failure led to a defect that is also in the released `3aab895`. Safari 27.3.1
keeps a page that is navigated away from, with its database engine. On OPFS a newly opened
CoffeeOS could then not start. On IndexedDB, returning with Back resumed the old copy of the
collection, and its next save **lost records** saved meanwhile. Both were reproduced in
Safari on a build of `3aab895`.

Fixed in [src/db.ts](src/db.ts) by `c79bd75` and `2e626bd` (Stage 79). Coverage:
`tests/page-return-checks.mjs`, run by `review-<browser>` and `review-opfs-safari`. Returning
with Back now reloads the page, so an unsaved draft is lost there.

Remaining gaps:

- Safari results and open Safari items are in [TESTS.md](TESTS.md).
- If the last Safari window closes while an update downloads, that update stays pending until
  a newer build is deployed. The active build keeps working. The `3aab895` worker does the same.
- Physical iPhone/iPad, the deployed host and live Google are unverified.

### 2026-12-30, the latest edit wins (Claude Opus 5.6, implementer self-check)

[Ticket](docs/tickets/latest-edit-wins.md), Stage 80 in [PLAN.md](PLAN.md), branch
`feat/latest-edit-wins`, commit `b898629` and the commits after it.

- **REV-20261230-01-F4: implemented; awaiting reviewer recheck.** A merge no longer stores a
  photo the app does not show. By default an old backup only gives its photo to a bean that
  has none; an override replaces the current photo with the backup's. This changes the rule
  in [src/db.ts](src/db.ts) (`planMerge`, `applyMerge`). Coverage: `tests/merge-checks.mjs`,
  run by `merge-<browser>`, and `tests/bean-upgrade.mjs`. A JPEG that an earlier merge
  already stored behind a WebP stays where it is.
- Focused results, choices and gaps are in Stage 80. Safari has not run on this change.

Two reviews of `baeb45e` followed: REV-20261230-05 approved it with one finding, and
REV-20261230-06 requested changes. The coordinator holds both reports. All fixes are
**implemented; awaiting reviewer recheck**.

| Finding | Priority | Defect | Fix and regression |
| --- | --- | --- | --- |
| REV-20261230-06-F1 | P2 | A retried upgrade could reuse a recovery copy without records saved in between | `fb8075c`; `tests/bean-upgrade.mjs` saves records in the previous build between failed attempts |
| REV-20261230-06-F2 | P2 | A JPEG without image data took a bean's empty photo slot | `124a765`; `checkOldBackupMerges` in `tests/merge-checks.mjs` |
| REV-20261230-06-F3 | P2 | Upgrading from before WebP photos causes one Drive upload | Accepted by the coordinator; documented in `ead43dd`, no code change |
| REV-20261230-06-F4 | P2 | Every invalid backup fixture failed at the manifest check | `dd2b4bf`; `tests/backup-interoperability.py`, `tests/backups-browser.mjs` |
| REV-20261230-06-F5 | P3 | Edit times stop at the end of year 9999 | Accepted by the coordinator; documented in `ead43dd`, no code change |
| REV-20261230-06-F6 | P3 | Wrong guidance on archived state, photos, formats and recovery copies | `ead43dd` |
| REV-20261230-05-F1 | P3 | Saving an imported session unchanged could alter a long number and count as an edit | `6dea7e0`, `1f8b45f`; `checkEditTimes` in `tests/merge-checks.mjs` |

The recheck of `c059695` in REV-20261230-06 resolved F1, F2, F4, F6 and 05-F1, and asked for
three more corrections, also **implemented; awaiting reviewer recheck**.

| Finding | Priority | Defect | Fix and regression |
| --- | --- | --- | --- |
| REV-20261230-06-F7 | P2 | A JPEG hidden behind a WebP was stored when the WebP could not be checked | `691923e`; `checkOldBackupMerges` in `tests/merge-checks.mjs` |
| REV-20261230-06-F8 | P2 | A changed photo check refused Override and Replace | `b2e6d68`; same check |
| REV-20261230-06-F9 | P2 | The upgrade tests reloaded after any startup timeout | `4176d37`, `b0cdfc4`; `tests/engine-stall.test.mjs`, `tests/harness.test.mjs` |

## Reviewer recheck and sign-off

Findings of REV-20261129-01, rechecked at `3aab895` by reviewers who had not written
those fixes:

| Finding | Disposition 2026-12-30 | Evidence |
| --- | --- | --- |
| REV-20261129-01-F1 | Resolved for its stated criterion; the later checkpoint window is REV-20261230-01-F1 | [REV-20261230-01](docs/reviews/REV-20261230-01.md) |
| REV-20261129-01-F2 | Resolved | [REV-20261230-03](docs/reviews/REV-20261230-03.md) |
| REV-20261129-01-F3 | Resolved | [REV-20261230-03](docs/reviews/REV-20261230-03.md) |
| REV-20261129-01-F4 | Resolved | [REV-20261230-01](docs/reviews/REV-20261230-01.md) |
| REV-20261129-01-F5 | Resolved | [REV-20261230-01](docs/reviews/REV-20261230-01.md) |

### 2026-12-30 · REV-20261230-04 (Claude, Opus 5.6; wrote none of the code or fixes)

[Report](docs/reviews/REV-20261230-04.md). Every finding marked "Implemented" above is
**resolved**. REV-20261230-01-F4 stays open for the user.

| Range | Result |
| --- | --- |
| `3aab8951389db09f99f15ef59760f37aae226622..2b45513a676e05de2df430eb82af9cf5815e65b7` | No new findings; signed off |
| `2b45513a676e05de2df430eb82af9cf5815e65b7..c79bd75e0893fbba35e6ddc0c4e055c9feffcfa9` | One finding, REV-20261230-04-F1 (P2); sign-off withheld |
| `2b45513a676e05de2df430eb82af9cf5815e65b7..2e626bd3878e9d8f820ed36d6295cdac613eb095` | REV-20261230-04-F1 resolved; signed off |

The sign-off rests on Node and static evidence. It is not Safari, full-suite or deployment
approval; [TESTS.md](TESTS.md) lists the open Safari items. [Review ledger](REVIEW_LEDGER.md)

### 2026-12-30 · The latest edit wins, `7f3878ae56cd88de7767f935277d6c5932fbb317..7ae5e1c0b92f3ff56c965154c0b1049fbf8abec3`

Two reviewers who wrote none of it worked independently and both **approve** `7ae5e1c`:
[REV-20261230-05](docs/reviews/REV-20261230-05.md) (Claude Opus 5.6) and
[REV-20261230-06](docs/reviews/REV-20261230-06.md) (GPT-6.3 Astra).

- **Resolved:** REV-20261230-01-F4, REV-20261230-05-F1 and F2, REV-20261230-06-F1, F2, F4 and
  F6 to F9. These supersede "awaiting reviewer recheck" above.
- **Accepted:** REV-20261230-06-F5 by the user (edit times end at year 9999), and F3 by the
  coordinator (one Drive upload after old JPEG photos are converted), reported to the user.
- **Open, not blocking:** the unexplained Firefox stall while the database worker loads, and
  the older rounding of newly typed 16-17 digit numbers.

This is code-review approval, not Safari, full-suite or deployment approval.

### 2026-12-30 · Implementer handoff for the Firefox stall

The open investigation in [REV-20261230-06 §3](docs/reviews/REV-20261230-06.md#3-firefox-startup-stall-assessment)
is fixed in tests/fixture-server.mjs and tests/bean-upgrade.mjs (`76962df`, written by
GPT-6.3 Astra). The fixture changed the service worker on rollback, aborting an
in-flight Wasm response in Firefox. The new assertion checks the deliberate worker change
and stable bytes on rollback. The F9 classification and nonzero exit remain intact.
[Stage 81](PLAN.md#stage-81-keep-the-upgrade-fixtures-isolation-worker-stable) records
the Firefox self-check, controls and remaining gaps. This does not classify every earlier
timeout or establish Safari behavior.

**Independent review, 2026-12-30 (Claude Opus 5.6, code and logs only): approved at
`76962df57799831daaff52ed6519daf3c7ac3550`.** No blocking findings. The recounted logs match the
report. The slowed runs (9/10 before, 0/10 after), the traces and the single-page control
support the cause; 1/160 against 0/160 alone would not. Open, not blocking:

- **P3:** a genuinely interrupted engine download in the app leaves startup waiting up to 120
  seconds for an error, because DuckDB does not report the failure. Saved data is not touched
  and Reload is offered after about 10 seconds. Suggested: report the worker's unhandled
  rejection as a normal worker error.
- The full Firefox upgrade matrix has not been repeated with the fix.
- Rolling the site back to a release from before offline support would replace the active
  service worker immediately, so avoid that.
