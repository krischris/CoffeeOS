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
- **UNSTABLE upgrade suites in Firefox**: startup sometimes stalls while the database worker
  loads, before any storage code runs. Also seen in released builds; cause unknown. One reload
  opened all records. The harness reports such a run as unstable and exits nonzero.

Resolved in Safari at `7f3878a`: `review-opfs-safari` passed in full, and the page-return check
passed on IndexedDB with `restored: true` for leaving while open and while starting.
