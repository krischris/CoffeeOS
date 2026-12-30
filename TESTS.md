Open test items after 2026-12-30 (Safari 27.3.1, macOS).

- **NOT RUN in Safari since Stage 80**: `review-*`, `photos-*`, and `upgrade-legacy`, `-jpeg`,
  `-archive` and `-recent`, on both backends. Their earlier passes predate Stage 80.
- **FAILED offline-safari, offline-opfs-safari** at `7f3878a` (`2026-12-30T15-11-05.615Z-42462`
  under `.cache/worktrees/ui/.cache/test-runs/`): 12 checks passed in each. The last step, an
  update interrupted by closing the last window, opened the app offline and then waited for
  the status `ready`, which stays `preparing` while Safari holds that update. The test no
  longer waits for it, but the corrected step has not run in Safari.
  Reproduce: `uv run npm test -- --only offline-safari,offline-opfs-safari`
- **NOT REPEATED upgrade suites in Firefox** with the Stage 81 fixture fix. The stall came from
  the upgrade fixture replacing its service worker during the Wasm download. Slowed starts
  stalled 9 of 10 times before the fix and 0 of 10 after. A recurrence still makes the suite
  unstable and the exit code nonzero.

Passed in Safari at `ac68d71` (Stage 80): `merge-safari`, `merge-opfs-safari`,
`upgrade-edit-time-safari`, `upgrade-edit-time-opfs-safari`, `backups-safari`, `drive-safari` and
`db-safari`. `merge-safari` first timed out (`2026-12-30T19-10-49.165Z-20255`) while macOS
logged its window as covered, then passed uncovered (`2026-12-30T19-24-13.235Z-24993`). Keep
the Safari window uncovered during these runs.

Resolved in Safari at `7f3878a`: `review-opfs-safari` passed in full, and the page-return check
passed on IndexedDB with `restored: true` for leaving while open and while starting.
