Open test items after 2026-12-30 (Safari 27.3.1, macOS).

- **NOT RUN Stage 80 in Safari**: the edit-time upgrade, the merge rule and the import choice
  have only run in headless Firefox. Run on both backends:
  `uv run npm test -- --only merge-safari,merge-opfs-safari,upgrade-edit-time-safari,upgrade-edit-time-opfs-safari,backups-safari,drive-safari,db-safari`
  then `review-*`, `photos-*` and the
  other `upgrade-*` suites. Earlier Safari passes of these suites predate Stage 80.
- **FAILED offline-safari, offline-opfs-safari** at `7f3878a` (`2026-12-30T15-11-05.615Z-42462`
  under `.cache/worktrees/ui/.cache/test-runs/`): 12 checks passed in each. The last step, an
  update interrupted by closing the last window, opened the app offline and then waited for
  the status `ready`, which stays `preparing` while Safari holds that update. The test no
  longer waits for it, but the corrected step has not run in Safari.
  Reproduce: `uv run npm test -- --only offline-safari,offline-opfs-safari`

Resolved in the Stage 81 Firefox self-check (uncommitted): the upgrade fixture repeatedly
replaced the isolation service worker and interrupted Wasm downloads. The worker now changes
only at the deliberate upgrade. A slowed transfer reproduced 9 stalls in 10 starts before
the fix and none in 10 after. The legacy checks passed on OPFS and IndexedDB. Any recurrence
still makes the suite unstable and the harness exit nonzero.

Resolved in Safari at `7f3878a`: `review-opfs-safari` passed in full, and the page-return check
passed on IndexedDB with `restored: true` for leaving while open and while starting.
