# Google Drive backup and recovery (Stages 24–25)

Google Drive is optional. File backups and brewing work without a Google
connection. For offline reopening, first keep the production app open online
until **IO → Offline use** reports readiness. Drive authorization and transfers
still need an internet connection. There is no automatic background sync. Stage 41 remembers a valid
Google connection between visits until the access token expires.

## Google app configuration

CoffeeOS ships with the public web OAuth client registered for this app:

`336592974400-o78vsk4u36ggvfj5u72ppmif98sktsqj.apps.googleusercontent.com`

Users can select **Connect Google Drive** directly in IO. There is no client-ID
entry field or temporary diagnostic panel. No client secret, service-account key
or refresh token belongs in the browser build.

The Google Cloud project must enable **Google Drive API**, configure consent
branding/audience, and authorize the exact JavaScript origins used for CoffeeOS.
Keep `https://krischris.github.io` registered (origins do not include
`/CoffeeOS/`). For local live testing, add both `http://localhost` and
`http://localhost:5174` to the same client's Authorized JavaScript origins, then
open `http://localhost:5174/?drive-debug=1`. The user reports adding localhost
on 2026-10-27. Ports and `127.0.0.1` are distinct origins; register exactly the
origin you use. Local automated tests simulate Google and need no Google origin
configuration. For an External app in Testing, add the Google accounts being
used as test users. Grant only
`https://www.googleapis.com/auth/drive.file`, `openid`, and `email`.
The GIS popup token model does not require a redirect callback URL.

For public OAuth branding, use `https://krischris.github.io/CoffeeOS/` as the
application homepage and `https://krischris.github.io/CoffeeOS/privacy.html` as
the privacy-policy URL after deploying the build that includes it. The app's
About & privacy header link opens the same text in a scrollable overlay; the
public URL also works independently without login or database initialization.
The homepage includes an app description and a direct privacy-policy link in its
initial HTML, readable without JavaScript. This basic view also remains visible
during startup or a startup failure; successful startup replaces it with the app.

For a separate deployment, `VITE_GOOGLE_CLIENT_ID` can override the public default
in `.env.local` or through the Pages workflow's matching Actions variable.
An unset or empty variable uses the app's registered public client ID.

See Google's [setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid),
[browser token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
and [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth).

## Connect and sync

**Connect** opens a small CoffeeOS authorization window. Press **Continue with
Google** there to select your account and grant permissions. Return to CoffeeOS.
Your selected email appears after the token's scopes and Google's userinfo
response have been checked. If your browser blocks the authorization window,
allow it and try again; Disconnect cancels a pending connection immediately.
Closed windows also expire after three minutes.

One sync runs after authorization:

- A collection with any beans or sessions is compared with the most recently
  uploaded snapshot. Identical contents show “Already backed up” without an
  upload. Changed contents upload a new immutable `.coffeeos` snapshot. Stage 68
  keeps the latest two tracked snapshots from this device for each Google account;
  older tracked files move to Drive Trash after the new upload is verified.
- A successfully opened, unchanged empty collection downloads and validates the
  most recently uploaded completed snapshot and imports it transactionally.
- Empty local and empty cloud collections show “No Drive backup yet.” There is no
  empty upload, and a failed lookup is never treated as empty history.

**Sync now** repeats that behavior once. Saving a brew, navigating, reloading and
completing an import do not trigger a sync. Counts and date describe the captured
snapshot; edits during upload wait for your next Sync now. A write during recovery
stops the import, including a write followed by deletion back to empty.

Drive transfers and local `.coffeeos` backups have no application-imposed
collection size cap. Browser capacity, the version 1 ZIP format and Google Drive
quotas still apply. Users manage their own storage and data usage.
The Drive folder has the visible name **CoffeeOS Backups**, but discovery uses
private app metadata, not the display name or a remembered folder ID. Renaming
it does not change its identity. All marked folders are retained; the lowest folder
ID is the stable upload destination. Paginated history discovers completed
app-marked snapshots throughout the authorized account, including moved files.
Incomplete searches stop safely. Ordering uses server `createdTime`, then file ID
ascending for ties; this is upload order, not proof of latest edits.

Uploads use Google's [resumable protocol](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
with 1 MiB chunks and app properties `coffeeosKind=snapshot-v1`, `backupId`,
`archiveSha256` and optional `contentSha256V1` to `contentSha256V4` (see Google's
[private app properties](https://developers.google.com/workspace/drive/api/guides/properties)). The folder retains
`coffeeosKind=backups-folder-v1`. Success
requires server size and SHA-256 verification. Interrupted chunks query the same
session's confirmed offset before resending. Transient reads/status probes retry
up to three times with bounded backoff. An upload chunk also gets three retries;
confirmed progress resets that count. A download stops after 60 seconds without
data, however long the whole transfer takes. An uncertain upload is reconciled using
the same backup ID; no blind second upload is started. Expired sessions stop with
an unconfirmed result: inspect history and keep a local backup before a new sync.

`contentSha256V1` is a logical SHA-256 fingerprint, separate from the archive's
integrity checksum. Version 1 reads both captured Parquet tables in ID order,
with fixed schema column order. Each row is a JSON array: strings remain exact,
missing values are null, dates use ISO dates, timestamps retain six fractional
digits, and doubles use big-endian IEEE-754 hex bytes (including signed zero).
Each fixed block of 256 rows is hashed; the final hash covers the version tag
`coffeeos-content-v1` and ordered table names, column names/types, counts and block
hashes. Backup IDs, capture dates, ZIP timestamps, Parquet layout and insertion
order do not affect it. A future algorithm must use a new metadata key/version.

New snapshots compare using Drive metadata without downloading the archive.
Older snapshots without a usable content hash are downloaded, fully validated
and fingerprinted before comparison; their files remain untouched. Failed
listing, validation or comparison stops sync and preserves local data. The
comparison uses the newest snapshot only: reverting to an older collection
uploads a new snapshot so empty-collection recovery still finds that state.
The comparison does not depend on a local content-hash cache. Collection storage
identities and archive formats are unchanged.

### Two-backup retention (Stage 68)

An app-path/account-scoped localStorage ledger (`coffeeos-drive-backups:/CoffeeOS/:<account-id>`
on production) retains a versioned random phone/browser session ID, backup IDs,
archive SHA-256 hashes and confirmed Drive file IDs. New uploads also carry the
private `backupSessionId` property. This identity survives reload, token expiry,
Disconnect and switching away and back to the same account. It contains no token
or coffee records. Clearing this browser storage starts a new tracking session.

Cleanup requires a locally recorded backup ID/hash and matching server session
marker, file ID (once confirmed) and checksum. It uses completed paginated history,
keeps the latest and previous owned backups by server upload order, rechecks each
older file's identity, then [moves it to Drive Trash](https://developers.google.com/workspace/drive/api/guides/delete#move_a_file_to_the_trash).
This removes it from the backup folder/history while allowing recovery from Trash
until Google deletes it. Other phones' snapshots, copied files with different IDs
and older untracked archives are retained; matching collection contents or file
names alone never proves ownership. Existing pre-Stage-68 archives cannot be
attributed safely to this phone and are not automatically adopted or removed.

Intent is saved before uploading so an accepted file with a lost response can be
recognized after reload. New uploads stop if local tracking cannot be read or
saved; malformed tracking is preserved for recovery. A verified upload remains a
success if cleanup fails, with a visible pending-cleanup message. Unchanged Sync
retries cleanup without uploading, and changed Sync must finish pending cleanup
before adding another snapshot. Temporary extra files can remain after network,
permission or cancellation failures. No cleanup runs during empty-collection
recovery, restore, reopening, history refresh or Disconnect. A per-account Web
Lock serializes sync/tracking changes across windows.

Progress reports transferred bytes. Cancel stops pending requests, but a request
already accepted by Google may finish. Refresh history before starting another
upload. Authorization expiry offers **Reconnect to resume transfer** from a new
user gesture. Choose the same account; the pending operation resumes without
another connect-time sync. Session URLs and archive buffers stay in memory only.
Reloading loses the transfer session; inspect history before starting again.

CoffeeOS saves the verified account identifier/email, access token, its original
expiry and whether backup was enabled in app-path-scoped `localStorage`
(`coffeeos-drive-authorization:/CoffeeOS/` on the production path). The value has
schema version 1 and is tied to the configured OAuth client. Tokens never enter
the collection database, exports, recovery copies or diagnostic reports. As with
other browser storage, scripts running on the same origin can access this cache;
it is not a protected OS credential store. There is no refresh token.

The expiry comes from Google's `expires_in`, with the existing 30-second safety
margin; it is never extended on reload, use or save. A valid connection reappears
after reopening, with no popup, Google request or automatic sync. The first explicit
Drive operation rechecks Google's userinfo response and requires the original
account before accessing Drive. Network/verification failures stop the operation;
they never become empty history or trigger a different account/dataset.
Expired, malformed, incompatible-client or rejected credentials are discarded.
Expired credentials are removed by a timer while the app runs, or on the next
open if it was closed/suspended. When storage is blocked/full, the connection
works in memory and the UI explains that reopening will require reconnecting.
Disconnect and Switch account remove the saved connection. Connection changes
in another window cancel this window's pending work. A local restore that is
already being applied finishes first; the window then disconnects. Switching still requires
explicitly enabling backup, even if the page is reloaded before confirmation.

## Restore and switch accounts

**Restore from Drive** lists completed snapshots. After a sync upload, the
previous latest cloud snapshot stays selected, so the new upload does not obscure
it. Choose an older snapshot explicitly if a newer one cannot be validated.
**Review selected backup** pins its file ID and validated archive bytes, and shows
cloud/local counts and how many records a merge would add, update, keep or leave unchanged.

- **Merge with local collection** adds new IDs and keeps local-only records. Where a
  record differs, **Keep latest changes** (the default) keeps the version edited last, and
  **Override with backup** takes the cloud version even if it is older. The counts follow
  the choice, which is never remembered. See
  [the merge rule](backup-format.md#merge-rule).
- **Replace local collection** is a separate explicit confirmation. It adopts
  exactly the reviewed snapshot whatever that choice, removing local-only records, including when the
  snapshot is empty. An immutable durable recovery copy is retained first. Both
  tables change together inside a transaction; storage/backend identity stays the
  same. If recovery creation or pre-commit work fails, local records are kept.
- Local changes after preview require review of refreshed counts and another
  confirmation. Cancel leaves the collection unchanged. A post-commit storage
  warning means the change happened: export a backup, do not repeat the restore.
- Internal recovery copies remain after reload; neither successful restores nor
  Disconnect delete them. IO does not expose recovery-copy controls.

Restoring never immediately uploads its result. Use Sync now explicitly later.
**Switch account** clears the old token, pending state and selections. Connect the
new account, then explicitly select **Enable backup to this account** before any
collection transfer. **Disconnect** keeps all local records and Drive files; it
does not revoke Google's grant. Manage that separately in your Google account.

The app still uses the registered OAuth client and existing scopes. No Google
Console publication or consent changes are performed by this implementation;
Testing-mode access is not evidence that all Google users can authorize.

## Automated verification

The temporary Stage 26 panel was removed in Stage 28. Adapter self-tests and the
read-only round-trip helper are now in `tests/driveChecks.ts`, outside the normal
app bundle. Run `uv run npm run test:drive` against Vite with isolated Safari, or
`TEST_FIREFOX=1 uv run npm run test:drive` against the isolated Firefox endpoint.
Those regressions simulate Drive and do not establish real Google authorization.
The normal Connect/Sync now flow is used for live-service acceptance.

## Your live device acceptance checklist

Keep a local file backup first. No destructive test/reset is needed in your
normal browser profile.

- Connect on your iPhone in Safari. Confirm the selected account, isolated
  database page and successful small upload. Inspect the new `.coffeeos` file
  in Drive. Note any visible error if authorization or transfer fails.
- Sync unchanged records again and confirm no additional file appears. Edit and
  sync several times; confirm only the latest two files from this tracking session
  remain in the folder and older ones appear in Trash. Other devices' and old
  untracked archives must remain untouched.
- Use a genuinely fresh browser profile or another device on the **same origin**
  to recover the uploaded fixture into its empty collection. Compare beans,
  photos, linked sessions, comments, nulls, dates and numeric precision. Reload
  and compare again. Do not clear your original browser's storage to test this.
- Repeat authorization in Home Screen mode. Check touch targets, keyboard and
  background/foreground interruption. Desktop Safari automation does not cover
  physical iOS behavior.
- Disconnect, deny authorization, and try offline usage: brewing and local file
  backups should remain available. Corrupt or unsupported newest cloud backups must
  stop recovery clearly and leave local data intact.

## Isolation and deployment

The main database page keeps COOP `same-origin` and COEP `require-corp`.
`drive-auth.html` alone uses COOP `same-origin-allow-popups` and COEP `unsafe-none`
so Google's popup can return its callback. Google's script loads only inside this
optional helper. The isolated database page receives the result over a random,
one-time same-origin BroadcastChannel with a three-minute lifetime. Tokens are
never sent in URLs, logs or exports; only the verified credential cache described
above persists the access token. The URL fragment carries
only the random channel name and is immediately removed by the helper.

Vite dev/preview and the existing isolation service worker apply the helper-only
exception. An independent static host that adds isolation headers itself must
configure that same exception; its HTTP headers cannot be weakened by HTML meta
tags. GitHub Pages relies on the scoped service worker for isolation; test the
actual deployed origin and updated service worker before claiming login works.
The helper does not register a worker, open the database or select a backend.
All existing storage identifiers and the deployment origin remain unchanged.

References: [GIS popup/COOP setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid),
[token API](https://developers.google.com/identity/oauth2/web/reference/js-reference),
[Drive upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads),
[file metadata](https://developers.google.com/workspace/drive/api/reference/rest/v3/files)
and [listing completeness](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list).

## Capacity and verification limits

Stage 29 removed the former Drive/local size ceilings; this workflow preserves
that decision. Downloads enforce the server-declared byte length while reading,
then verify archive hashes and schema. Packaging, validation and pinned previews
still hold full archives in memory. A configured unlimited size is not an iPhone
memory guarantee. Backgrounding/closing the app can interrupt transfers.

Local simulated-service checks are distinct from real Google testing. Stage 24
was accepted by the user on 2026-10-27 after private testing. Stage 25 still needs
live history, interrupted transfer/reauthorization, cross-profile restore and
physical iPhone/Home Screen verification on the deployed origin. Do these with
dedicated fixtures and a local backup; desktop automation cannot establish them.

## Opt-in live failure diagnostics (Stage 34)

Deploy the candidate build, then open:

`https://krischris.github.io/CoffeeOS/?drive-debug=1`

Open Chrome DevTools → Console, then use Connect/Sync now as usual and reproduce
the failure. Console lines prefixed `[CoffeeOS Drive]` show stages and safe HTTP
statuses. Leave that page open until the report is copied; diagnostics are held
only in memory and reset on reload.

Copy the report in the Console:

```js
copy(coffeeosDriveDebug.report())
```

For a read-only check of the current local collection and archive pipeline:

```js
await coffeeosDriveDebug.runLocalChecks()
```

Then copy the report again. Local checks capture, package, validate and compare
all stored fields through rollback-only staging. They do not authorize Google,
upload, import, replace, create recovery copies or change collection revisions.
A local edit during comparison stops safely. Avoid starting another operation
while collecting the report so its sequence stays easy to follow.

Reports contain phases, relative timing, safe exception categories/source
locations and environment capability flags. They exclude tokens, email, record
contents/counts, file IDs, SQL, archive bytes, upload-session URLs and raw server
or exception messages. Do not share an unfiltered network trace, HAR, cookies or
Google authorization URL. Ordinary visits without `drive-debug=1` expose no
diagnostic global and emit no diagnostic console events.

Chrome debugging uses a separate project profile and does not inherit normal
Google cookies. The normal profile may reuse an existing Google login, with
account selection/consent still controlled by Google. A blank automation popup
is not evidence that the normal login callback failed. Stage 35 fixed the post-login native-fetch receiver failure. User-assisted Chrome
localhost testing subsequently passed authenticated history, an 8,856-byte
synthetic upload, pinned download and exact preview comparison. Extended live
transfer/recovery and physical-device checks remain separate from that result.

## Review remediation (Stage 44)

Automatic recovery into an empty collection has a local apply boundary. Cancel
and Disconnect remain available before apply; after apply starts they are disabled
until the database reports its outcome. A completed recovery refreshes the app
and reports recovered counts without another cloud request. A committed durability
failure reports that records are already applied and asks for a local backup;
it must not be presented as a cancelled transfer or invitation to retry.

Pending Switch account confirmation uses a separate app-path-scoped decision key
in localStorage, with sessionStorage as a fallback. It contains no token/account
or collection data and survives credential expiry, invalidation and reload before
new authorization. Enable and explicit Disconnect clear the pending choice.
If neither decision store can retain a switch, Switch account leaves the current
connection in place and shows a recoverable storage error. When neither decision
store can be read/written safely on open, a fresh connection requires
Enable confirmation before any Drive request. Ordinary first connections with
usable decision storage retain their connect-and-sync behavior.


Historical whitespace-only names/IDs use CoffeeOS backup format 3, preserving
original IDs and links exactly, including any damaged legacy photo bytes.
Historical schema 1 recoveries retain formats 1/2/3. Current snapshots use
format 6/schema 4 with WebP photos, archived beans, edit times and independent legacy
text/photo contracts.
JPEG-to-WebP conversion changes the photo representation once after retaining an
internal copy of the original data. WebP content hashes use the additive
`contentSha256V2` property; collections without non-null WebP retain the unchanged
v1 algorithm and property. Archived beans use `contentSha256V3`, and known edit times
`contentSha256V4`. Adding edit times in an
upgrade changes neither, so it uploads no new backup. Converting old JPEG photos to WebP
does: the next sync after it uploads one. Existing cloud files are never rewritten; Stage 68
removes older locally tracked files under the two-backup policy described above.
Local/Drive previews disclose compatibility requirements. Sync retains an old
unreadable file and uploads a new preserving snapshot even if its content hash
matches. Format 3 supports normal merge, replacement, empty-collection recovery
and read-only diagnostics. See [backup formats](backup-format.md#format-3-preserve-historical-whitespace-only-required-text).
