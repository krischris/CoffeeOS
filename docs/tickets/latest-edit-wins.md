# Ticket: the latest edit wins when merging

Requested by the user on 2026-12-30. Replaces the "backup's photo wins" decision for
REV-20261230-01-F4 made earlier that day, which was never merged.

## Problem

Merging a backup overwrites every differing record with the same ID, even from an older
backup. CoffeeOS stores no edit time, so it cannot tell which version is newer. A backup
from before WebP also stores its photo where the app never shows it (REV-20261230-01-F4).

## Rule

For a bean or session that exists on both sides, the whole record edited last is kept.
Beans and sessions are decided separately. Fields of two versions are not mixed, with one
exception for photos below.

| This device's edit time | Backup's edit time | Result |
| --- | --- | --- |
| known | known | The later one wins. If equal, keep this device's record. |
| known | unknown | Keep this device's record. |
| unknown | known | The backup's record wins. |
| unknown | unknown | Keep this device's record. If a bean here has no photo, take the backup's usable photo. |

- If all other fields match, the record is unchanged; keep the later known edit time.
- Records only in the backup are added with their own edit time, known or not. Records only
  on this device stay.
- **Replace** still restores exactly what the backup holds, edit times included.
- A merge never removes a bean's photo except when a later known edit wins.

## Edit time

- Add a nullable `updated_at` (UTC, microseconds) to beans and brew sessions. NULL means
  unknown. Upgrading must not invent times for existing records.
- Set it when the user adds or edits a record, or archives or unarchives a bean. Automatic
  work such as photo conversion does not set it. A save that changes nothing does not either.
- A new edit time is always later than the record's previous one, even if the device clock
  went backwards or an imported time lies in the future.

## Compatibility

`AGENTS_implementer.md`, "Data compatibility and persistence", applies in full.

- Existing OPFS and IndexedDB collections upgrade additively, with an immutable recovery copy
  before any change. A failed or interrupted upgrade keeps every record and can be retried.
  Follow the existing pattern for `archived_at` and WAL recovery.
- Formats 1-5 and old CSV/Parquet files stay readable; their edit times are unknown. New
  backups use a new format and data schema version. Exports carry the edit time.
- Upgrading alone must not cause a new Drive backup. Follow the existing rule that all-null
  optional columns do not change the content fingerprint.
- Drive restore uses the same rule and counts as a local import.
- A recovery copy is still kept before a backup or Drive merge overwrites anything.

## Interface and documentation

- The preview shows how many records will be added, updated, and kept because this device has
  the version to keep. The preview must match what the merge then does.
- Replace the wording that says matching records are always overwritten, in the app,
  `README.md`, `docs/backup-format.md` and `docs/google-drive-backups.md`.
- No edit time needs to be shown on beans or sessions.

## Out of scope

- Remembering deletions: a record deleted here is still added again by an older backup.
- Merging individual fields, live sync, and showing edit history.

## Acceptance criteria

1. Every row of the rule table holds for beans and sessions, through archive, CSV, Parquet,
   combined-file and Drive merges where they apply.
2. Repeating a merge changes nothing, and its preview says so.
3. Merging two old backups in any order never leaves a bean without a photo it had before.
4. Populated collections from the released `3aab895`, and from the older baselines in
   `tests/suites.mjs`, upgrade on both backends with exact records and survive a reload.
   Their old backups still import.
5. An upgrade that fails or is interrupted keeps the data and succeeds on the next start.
6. Upgrading alone leaves the Drive fingerprint unchanged.
7. Replace and empty-collection recovery restore the backup exactly.
8. Regressions are in the maintained harness. `PLAN.md` has a Stage 80.

## Starting point and process

- Start from `main` at `7f3878a`. Branch `fix/import-old-photo` holds the superseded photo
  change. Only its correction to `coldLaunch` in `tests/offline-browser.mjs` and the matching
  `TESTS.md` text are still wanted.
- Implementer: a fresh Opus 5.6 agent at high effort. Reviewers: GPT-6.3 Astra and a fresh
  Opus 5.6, both at high effort, working independently.
- Merge into local `main` after both reviewers approve. Pushing deploys the live site and
  needs a separate request from the user.
- Safari runs take over the user's screen and need their agreement first. List what still
  needs Safari as unverified.
