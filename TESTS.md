Open Safari items after the runs of 2026-12-30 (Safari 27.3.1, macOS). The full run
`2026-12-30T13-31-41.567Z-12028` passed 22 of 28 entries. Three of the six failures are
resolved: `db-safari`, `review-safari` and `diagnostics-safari` passed later focused runs.
The `review-opfs-safari` failure in that run was a test-helper fault, since fixed.
Artifacts are under `.cache/worktrees/ui/.cache/test-runs/`.

- **FAILED review-opfs-safari**: swipe checks, at a different step in each focused run:
  `trusted pointer captured across move` (`2026-12-30T14-01-16.563Z-22380`) and
  `session immediate contact feedback` (`2026-12-30T14-15-39.579Z-25749`). The same checks
  passed in the full run. Lost window focus is suspected, not proven. The later checks
  (editing, deletion, UI fixes, archiving, backups, worker recovery) have no complete
  result on Safari/OPFS.
  Reproduce with Safari in front and no other input: `uv run npm test -- --only review-opfs-safari`
- **FAILED offline-safari, offline-opfs-safari** (`2026-12-30T15-11-05.615Z-42462` under
  `.cache/worktrees/ui/.cache/test-runs/`): 12 checks passed in each. The last step, an
  update interrupted by closing the last window, opened the app offline and then waited for
  the status `ready`, which stays `preparing` while Safari holds that update. The test no
  longer waits for it, but the corrected step has not run in Safari, so the exact records
  after such an interruption are unconfirmed there.
  Reproduce: `uv run npm test -- --only offline-safari,offline-opfs-safari`
- **NOT RUN tests/page-return-checks.mjs in Safari at `2e626bd`**: the version at `c79bd75`
  passed on IndexedDB. The new "starting" case needs `restored: true` in its log to prove
  the startup fix. `review-safari` and `review-opfs-safari` run it.
