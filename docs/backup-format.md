# CoffeeOS backup formats 1–6

New backups always use format 6. Formats 1–5 are historical: they stay readable, and only
retained recovery copies from older releases still package as one of them. Where a section on
an older format says what an export uses, it describes releases of that time.

This is the normative archive and logical data schema contract. The generated
[example-v1.coffeeos](fixtures/example-v1.coffeeos) includes three beans (one with
a JPEG, one with no sessions), two sessions, nulls, empty strings, Unicode,
a multiline comment, microsecond timestamps and binary64 precision examples.

## Container and identification

A `.coffeeos` file is an ordinary, unencrypted, single-disk ZIP, with exactly
three files at its root: `manifest.json`, `beans.parquet`, `brew_sessions.parquet`.
No directories, duplicate names, symlinks, additional files, encryption, ZIP64,
absolute paths or path traversal are accepted. Local and central metadata must
agree, file ranges must not overlap, and CRC32 must match. Standard ZIP extra
fields and comments are allowed; ZIP64/AES extra fields are rejected. Data
descriptors (with or without signature) are supported. Export uses STORE;
import supports STORE and raw DEFLATE. Tables are independently readable standard
Parquet, never joined. Empty tables carry the full schema and are valid.

Downloads use `application/zip` and a filename such as
`CoffeeOS-2026-10-27T143000Z.coffeeos`. Filename and MIME type are hints only:
import validates contents and accepts a `.zip` copy and empty/generic MIME types.
No registered CoffeeOS media type is claimed.

The implementation pins MIT-licensed **fflate 0.8.3**. Its installed `zipSync`
(level 0) writes STORE; its incremental `Inflate` receives 1024-byte input chunks.
An independent header/directory audit precedes extraction, because a ZIP decoder
alone does not enforce the contract. Only fixed entry names enter memory; no
archive path is written to browser storage. The dependency is browser JavaScript
and uses typed arrays; Safari is checked with the application. Its general ZIP
limits are deliberately narrowed by this reader. The distributed license is
`public/fflate.LICENSE.txt`. See [fflate documentation](https://github.com/101arrowz/fflate).

## Manifest

`manifest.json` is UTF-8 JSON (invalid UTF-8 or JSON fails). Required properties:

| Property | Type and rule |
| --- | --- |
| `format` | String, exactly `coffeeos-backup` |
| `format_version` | Integer: 1 for historical healthy archives, 2 for legacy photos, 3 for legacy text, 4 for WebP-capable archives, 5 for archives with archived beans, 6 for archives with edit times (contracts below) |
| `data_schema_version` | Integer: 1 for formats 1–3, 2 for format 4, 3 for format 5, 4 for format 6; independent of internal database schema |
| `backup_id` | UUID with standard hyphens, RFC variant and version 1–8; identifies this export, never database or record identity |
| `exported_at` | UTC ISO 8601 `YYYY-MM-DDTHH:mm:ss[.fraction]Z`, 1–6 fractional digits when present, valid calendar date/time |
| `producer` | Object: `name` exactly `CoffeeOS`, `version` nonblank string, informational |
| `tables` | Array of exactly two descriptors, uniquely named `beans` and `brew_sessions`; descriptor order does not matter |

Each table descriptor requires `name`, exact `path` (`beans.parquet` or
`brew_sessions.parquet`), `row_count`, `byte_length`, `sha256`, `columns`, and
`primary_key: ["id"]`. Row counts and byte lengths are nonnegative safe integers;
length covers the entire uncompressed Parquet file. SHA-256 is 64 lowercase hex
digits over those exact bytes, including headers and footer. The sessions
descriptor also requires:

```json
"foreign_keys": [
  {"columns": ["bean_id"], "references": {"table": "beans", "columns": ["id"]}}
]
```

Beans may omit `foreign_keys` or specify `[]`. All identifiers and key descriptors
are validated against this contract; none are executed as SQL. `columns` is an
ordered array, with `name`, `logical_type`, `nullable`, and `unit` exactly as below.
Unknown informational object properties are ignored at all levels. They cannot
change required fields, units, array shapes, keys or compatibility. Producer
version is never a compatibility gate or storage identifier. Unsupported format
or data-schema versions fail before table loading, requiring an explicit future
reader/migration and fixtures.

Checksums detect corruption and mismatched files, **not authenticity**. This
archive contains readable personal data, comments and photos. It provides no
encryption. Opening it requires no account, password or network service.

## Logical tables and Parquet representation

The ordered schema 1 columns (formats 1–3) are below. Format 4/schema 2 appends
`beans.photo_webp`, format 5/schema 3 then appends `beans.archived_at`, and format
6/schema 4 appends `updated_at` to both tables, as specified in the contracts at the end.

| Table | Column | `logical_type` | `nullable` | `unit` |
| --- | --- | --- | --- | --- |
| beans | id | string | false | omitted |
| beans | name | string | false | omitted |
| beans | roast_date | date | true | omitted |
| beans | freeze_date | date | true | omitted |
| beans | created_at | timestamp_us_utc | false | omitted |
| beans | photo_jpeg | jpeg_data_url | true | omitted |
| brew_sessions | id | string | false | omitted |
| brew_sessions | bean_id | string | false | omitted |
| brew_sessions | brewed_at | timestamp_us_utc | false | omitted |
| brew_sessions | dose_g | binary64 | true | g |
| brew_sessions | water_g | binary64 | true | g |
| brew_sessions | time_str | string | true | omitted |
| brew_sessions | temp_c | binary64 | true | degC |
| brew_sessions | grind_um | binary64 | true | um |
| brew_sessions | comment | string | true | omitted |
| brew_sessions | yield_g | binary64 | true | g |
| brew_sessions | tds_pct | binary64 | true | percentage_points |
| brew_sessions | extraction_pct | binary64 | true | percentage_points |

`id`, `bean_id`, and bean `name` must be nonblank strings. IDs are unique per
table and sessions must reference beans **inside the archive**, even if the
local collection contains the missing bean. Dates/timestamps must be finite and
within years 0001–9999; dates are Gregorian calendar days. Numeric values are
finite IEEE 754 binary64, including zero; numbers are not recalculated or rounded.
`time_str` retains its original duration notation verbatim, with no numeric unit
assigned. Null, empty string and literal `\N` remain distinct. Photos remain in
`beans.photo_jpeg` as bounded JPEG base64 data URL strings (maximum 2,000,000
characters), consistent with existing photos. New archive validation also checks base64 encoding and JPEG start/end markers.

The pinned DuckDB-Wasm 1.33.1-dev57.0 emits BYTE_ARRAY with String/UTF8 annotation
for strings and photos, INT32 with Date annotation for dates, INT64 with
Timestamp(isAdjustedToUTC=false, timeUnit=microseconds) for timestamps, and
DOUBLE for numbers. Parquet columns are OPTIONAL, including required logical
fields; required values are enforced by manifest/schema and row validation.
The pinned runtime can normalize IEEE negative zero to positive zero when
materializing tables (also present in historical imports). Numerical zero is
preserved; sign-bit fidelity for zero is not guaranteed by this reader. This
boundary is separate from decimal precision and is recorded in PLAN.md.

The local DuckDB `TIMESTAMP` is timezone-naive: CoffeeOS interprets its stored
calendar components as UTC. External readers must apply that convention without
converting the values through local time. Export/import copies database tables
directly; table records never pass through JavaScript Date or JSON. See the
independent-reader verification below for emitted annotations and exact values.

`bean_name` is a derived session display field and is excluded. Paths, backend
metadata, lock names, credentials, browser settings and device identity are
excluded. Existing database and snapshot identities do not change.

## Format 2: preserve historically accepted damaged photos

New photo writes and default legacy imports require canonical base64 with JPEG
start/end markers. A historical CSV/Parquet file can contain photo strings accepted
by earlier builds that fail those checks. **Import an older backup → Preserve
damaged legacy photo bytes** explicitly allows the old bounded JPEG-prefix/base64
shape, without rewriting, decoding or discarding its bytes. Existing saved values
remain accessible on startup, and an unchanged historical photo can be retained
when editing its bean. Replacement photos still use the new validation.

Exports inspect their actual staged tables before offering a download. Among schema 1
tables, healthy ones package as format 1, and ones containing those old opaque photo
values as `format_version: 2`, `data_schema_version: 1`,
and the required manifest property `photo_encoding: "legacy-opaque-v1"`. This is
an explicit compatibility contract: only photo validation changes; the three
archive files, Parquet schemas, field meanings/units, checksums, limits and merge
rules remain identical. Format 2 readers accept the historical bounded photo
shape, keep the exact original string and disclose that some photos may not
display. They do not promise that the retained bytes decode as an image.

Format 2 filenames include `-legacy-photos-v2`; export and restore previews state
the compatibility requirement. Earlier CoffeeOS readers reject format 2 rather
than losing photos. Upgrade those readers before restoring it. Existing format 1
archives remain readable. Original historical files, original stored snapshots
and retained recovery bytes are never rewritten by this validation change.

If an earlier build produced an unreadable format 1 archive containing a damaged
photo, keep the original archive, extract its two Parquet files with a standard ZIP
reader, and import them through the explicit legacy preservation option. This
retains every original table value; the next export is readable. Drive
sync with a local legacy-photo collection checks the cloud archive format before
accepting an equal fingerprint, uploading a new preserving snapshot when an old
format 1 snapshot would otherwise be reused. Older Drive files remain intact.

## Consistency, bounds and merge

Both tables and their counts are captured in one serialized database operation.
Application writes cannot interleave. Logical readability is checked in a separate serialized staging/rollback operation.
Hashing and ZIP packaging run outside the database queue. Export fails without replacing an earlier prepared download
if the collection cannot fit the reader's limits.

There is no application-imposed cap on archive or total expanded collection
size. The manifest is limited to **64 KiB**; the ordinary ZIP format's 32-bit
sizes and offsets still apply (ZIP64 is unsupported). Entry sizes are inspected
before extraction; actual output is bounded by the declared entry size during
incremental decompression, with
length/CRC and SHA-256 checks afterward. Declared row counts never size an
allocation. A ZIP bomb with dishonest sizes fails before staging. Staging also
checks the actual ordered Parquet schema, counts, finite values, required fields,
unique IDs, photos and internal relationships before any live write.

Removing the collection size cap does not guarantee that every iOS device
can process every possible compressed Parquet file. Users manage storage and data
usage. Desktop Safari photo fixture
measurements and physical-device gaps are recorded in PLAN.md. A 30-photo,
30.8 MB archive completed on desktop but had high coarse process RSS (about
2.1 GiB across new Safari/WebKit processes). Processing at or above 1 GB has not
been measured. The six-photo 6.2 MB fixture completed with an
aggregate peak around 1.3 GiB; shared/native memory is included, so this is not
a JavaScript heap measurement or proof of physical iPhone safety. Parquet decoding
has its own working memory in DuckDB beyond the archive buffers.

Selection validates and previews date, producer, counts, and how many records will be
added, updated, kept as on this device, or are unchanged. Cancel makes no live changes.
Confirmation merges by ID under [the merge rule](#merge-rule) and the choice shown with the
counts, and retains records absent from the backup. This is not replacement restore. A
changed local collection refreshes the preview and requires a second confirmation. Both tables
apply in one transaction through the existing durable snapshot path. For the
IndexedDB backend, the snapshot transaction stays open until SQL COMMIT resolves,
so a failed SQL commit cannot publish a candidate snapshot. An IndexedDB abort
after SQL commit preserves the earlier durable snapshot and reports the committed
write warning. Pre-commit
errors roll back; an error confirming post-commit durability reports the committed
write warning and refreshes displayed data. Users must avoid duplicate retries
and save a backup before closing the tab in that case.

## Additive import recovery storage

Before an archive merge overwrites any existing record, and before an override of any
file type changes anything, CoffeeOS captures both live Parquet tables and counts, then atomically **adds** an IndexedDB record in
the existing `coffeos-snapshots` database (version 1), `snapshots` object store:

- key: `import-recovery-v1:<random UUID>`
- value: `{version: 1, exported_at: UTC timestamp, counts: {beans, brew_sessions},
  data: {beans: Uint8Array, brew_sessions: Uint8Array}}`

`add`, not `put`, prevents replacement even on a key collision. No recovery copy
is rotated or silently discarded. Failure (including quota, blocked storage, or
an undownloadably large recovery snapshot) aborts before live mutation. Copies
may remain after a failed/rolled-back import; each is still a valid pre-import
collection. No copy is necessary when every record is new or unchanged. This
storage is also required for OPFS imports that overwrite records; it does not
switch the selected backend. Existing `tables-v1`, `backend-v1`,
`schema-v1-before-photos`, OPFS database/WAL files and ownership lock are unchanged.

Recovery copies are internal safeguards and are not listed in IO. The internal
`listImportRecoveries` and `readImportRecovery` APIs retain access to existing
copies, which can still be packaged as standard `.coffeeos` archives. Routine
backups use Google Drive or Save local backup. No automatic reset or destructive
rollback is provided.

## Historical formats

The collapsed **Import an older backup** retains combined or separate CSV/Parquet
imports, including mixed formats, optional historical fields, and partial imports.
[The merge rule](#merge-rule) decides about records that already exist. Absent photo or
`archived_at` columns keep the existing values; explicit null photos and explicit null
`archived_at` remain meaningful. Unquoted CSV `\N` means NULL; quoted `""` and `"\N"`
retain empty strings and the literal marker. New archives never contain CSV.

## Read outside CoffeeOS

Python 3, `zipfile`, and PyArrow (install separately) can read the fixture:

```python
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json
import pyarrow.parquet as pq

with ZipFile('docs/fixtures/example-v1.coffeeos') as z:
    manifest = json.loads(z.read('manifest.json'))
    entries = {name: z.read(name) for name in z.namelist()}
    for spec in manifest['tables']:
        raw = entries[spec['path']]
        table = pq.read_table(BytesIO(raw))
        assert table.num_rows == spec['row_count']
        assert len(raw) == spec['byte_length']
        assert hashlib.sha256(raw).hexdigest() == spec['sha256']
        print(spec['name'], pq.ParquetFile(BytesIO(raw)).schema)
        print(table.to_pylist())
with ZipFile('repacked.zip', 'w', compression=ZIP_DEFLATED) as z:
    for name, raw in entries.items():
        z.writestr(name, raw)
```

`repacked.zip` is importable by CoffeeOS. No CoffeeOS-specific reader is needed to
read either Parquet table. Do not edit/repack only one entry without updating the
manifest hashes, lengths and row counts; validation will reject the mismatch.

## Format 3: preserve historical whitespace-only required text

Default CSV/Parquet imports now apply the archive's nonblank rule to bean IDs,
bean names, session IDs and session bean IDs. Validation uses the same SQL
whitespace predicate for every default import. Rejected imports do not change
live records or saved snapshots.

Older builds accepted some whitespace-only values (for example a quoted tab ID
or newline name). Existing storage remains readable without migration or
normalization. **Import an older backup → Preserve legacy whitespace-only names
and IDs exactly** explicitly permits these historical values. The older minimum
validation still applies: NULL, empty/space-trimmed-empty required strings,
duplicate keys, orphan sessions and invalid dates/numbers remain rejected.
Damaged photos have their own independent preservation checkbox.

Schema 1 tables containing these values package as format 3,
with `data_schema_version: 1`, `text_encoding: "legacy-whitespace-v1"` and
`photo_encoding: "legacy-opaque-v1"`. Format 3 includes format 2's photo
preservation allowance, whether or not that particular collection needs it.
All schemas, table paths, hashes, limits, relationships and units are unchanged.
Every original string is preserved, including IDs and foreign keys; no trimming,
replacement labels or reassigned IDs occur. The filename includes
`-legacy-fields-v3`, and local/Drive previews disclose the required reader version.

Schema 1 recovery exports still use format 1 when healthy, or format 2 for damaged
photos only. Newer tables declare the same text exception in formats 4–6 below.
Older readers reject format 3. If an old format 1/2 archive contains whitespace
fields that its reader rejects, retain the original, extract both Parquet tables,
and import using the explicit legacy text option (and photo option if needed).
The next export is readable. Internal recovery exports inspect the
saved bytes, so older immutable copies work without rewriting their keys or payloads.
Drive creates a new readable compatibility backup even when an unreadable older
archive has the same content fingerprint; the original remote file is retained.

## Format 4: WebP photos and additive schema 2

[example-v4.coffeeos](fixtures/example-v4.coffeeos) is a separate WebP example;
the historical format 1 example remains unchanged.

Format 4 uses `data_schema_version: 2` and
`photo_encoding: "jpeg-webp-v1"`. The schema 1 columns above retain their names,
types, units, ordering and meanings. Schema 2 appends one nullable VARCHAR column
to `beans`: `photo_webp`, logical type `webp_data_url`, with no unit. Its value is
a canonical `data:image/webp;base64,...` URL with a consistent RIFF/WEBP container
and VP8/VP8L image chunk. JPEGs remain in `photo_jpeg`; WebP is never disguised as
JPEG or written into that column. Sessions are unchanged.

Format 4 independently declares historical exceptions when needed:
`legacy_photo_encoding: "legacy-opaque-v1"` permits the original damaged JPEG
bytes; `text_encoding: "legacy-whitespace-v1"` permits historical whitespace
fields. Neither flag is implied by format 4. WebP structure remains validated
even when legacy JPEG preservation is enabled. Missing/unknown encoding or schema
contracts, manifest/payload schema mismatches, and undeclared damaged JPEG/text
values fail before live mutation. Older readers reject format 4 rather than
loading a partial collection. Retained schema 1 recoveries still package as
formats 1/2/3 without rewriting the original bytes.

New photo selections are encoded locally with bundled `@jsquash/webp` 1.5.0 and
its libwebp encoder, including Safari. Both Wasm variants and their JavaScript
are Vite-managed, same-origin assets in the offline manifest. No photo leaves the
device. Quality and dimensions adapt until the measured encoded WebP is at most
100,000 bytes, excluding data-URL/base64 overhead. Source size is not an upload
restriction. Bundled license notices cover jSquash, libwebp and wasm-feature-detect.

Internal database schema v3 adds `photo_webp` while accepting existing v1/v2
storage. Before an old schema changes, `schema-v2-before-webp` retains an immutable
original snapshot. A separate internal import recovery is durable before
converting saved JPEGs. Conversion updates only the photo fields in one
transaction: `photo_webp` receives the compressed result and `photo_jpeg` becomes
null. All record IDs, relationships and non-photo values remain exact. Damaged
historical JPEG bytes that cannot pass the existing JPEG marker contract, or that
the browser cannot decode, remain intact with an IO notice and do not block
startup. Other encoding failures roll back and show a recoverable startup error;
retries reuse the recovery copy of an unchanged collection. IndexedDB snapshot publication uses the existing
SQL/snapshot commit protocol; originals are not replaced by an empty database.

The `photo-webp-migration-v1` completion marker is saved only after durability is
confirmed. It prevents re-encoding or creating additional migration recoveries
on later launches. Historical backups remain importable with their original
JPEG bytes; the one-time upgrade does not rewrite retained recovery archives or
future historical imports. Normal new selections always use WebP. The existing
OPFS/WAL names, IndexedDB names, snapshot/backend keys, ownership lock and origin
are unchanged. The two migration keys are additive metadata, never storage identity.

Logical hashes retain the unchanged `coffeeos-content-v1` calculation when WebP
is absent or entirely null. Snapshots containing non-null WebP use
`coffeeos-content-v2`, including the WebP column/bytes with the existing ordering,
256-row blocks, microseconds and IEEE-754 bit encoding. Drive publishes and verifies
these under the additive `contentSha256V2` property; v1 continues to use
`contentSha256V1`. Old files and properties remain intact. Missing compatible
metadata triggers validated content comparison, never an assumed match.

## Format 5: archived beans and additive schema 3

[example-v5.coffeeos](fixtures/example-v5.coffeeos) archives its bean without
sessions; the format 1 and format 4 examples remain unchanged.

Format 5 uses `data_schema_version: 3`. Current snapshots use format 6 below. Format 5
keeps format 4's encoding contract exactly: `photo_encoding: "jpeg-webp-v1"` is
required, and `legacy_photo_encoding` and `text_encoding` are declared
independently when needed. Schema 3 keeps every schema 2 column, with its name,
type, unit, ordering and meaning, and appends one nullable column to `beans`:
`archived_at`, logical type `timestamp_us_utc`, no unit. NULL means the bean is
active. A value is the UTC instant it was archived, stored like `created_at` as a
timezone-naive microsecond timestamp read as UTC, and validated to years
0001–9999. Sessions are unchanged; archiving never alters a session or any other
bean field. Archived beans and their sessions are always included in backups.

Staging accepts only the nested historical Parquet shapes: schema 3, schema 2
(without `archived_at`) and schema 1 (without `photo_webp` and `archived_at`).
The staged shape must match the manifest's `data_schema_version`; a format 4
label on schema 3 tables, or the reverse, fails before live mutation. Older
readers reject format 5 rather than dropping archived state. Retained recoveries
without the column still package as formats 1–4 without rewriting their bytes.

**Merging without the column keeps local archived state.** A format 1–4 archive
or a historical CSV/Parquet file without `archived_at` neither compares nor
writes it: matching beans keep their local archived state and new beans arrive
active. Previews count such beans as unchanged when every other field matches.
A file with the column compares and applies its values, including NULL, like any
other field under [the merge rule](#merge-rule).
Separate-table CSV/Parquet exports gain `archived_at`; the combined file gains
`bean_archived_at` after `bean_photo_webp`. Both are optional on import.
Explicitly confirmed **replacement** restores exactly the archive's contents, so
replacing the collection with a format 1–4 archive makes every bean active.

Internal database schema v4 adds `archived_at` while accepting existing v1–v3
storage. Before any `ALTER`, or before any later IndexedDB write when an older
snapshot is restored, `schema-v3-before-archive` retains an immutable copy of the
original tables. Startup stores every pending recovery copy (including
`schema-v2-before-webp` for a direct upgrade from v1 or v2) before the first
`ALTER`, then adds all missing bean columns in one transaction. A failed copy or
`ALTER` therefore leaves the entry schema unchanged, shows a recoverable startup
error and keeps the storage openable by the release being upgraded from. The
migration rewrites no record. It checkpoints directly after the commit. The pinned
engine cannot replay an `ALTER` from the WAL while opening its main database, so an
upgrade closed before that checkpoint is finished on the next start by attaching
the same files, which replays the WAL, and checkpointing them; nothing is
discarded and other open failures still stop startup. The existing OPFS/WAL names, IndexedDB names,
snapshot/backend keys, ownership lock and origin are unchanged; the recovery key
is additive metadata, never storage identity.

Logical content hashes keep omitting optional all-null columns, so collections
with no archived bean keep their `coffeeos-content-v1` or `coffeeos-content-v2`
fingerprint and upgrading alone uploads no new Drive backup. Once any bean is
archived, `coffeeos-content-v3` includes `archived_at` (and `photo_webp` when any
WebP is present), using the existing ordering, 256-row blocks, microsecond
timestamps and IEEE-754 bit encoding. Drive publishes and verifies it under the
additive `contentSha256V3` property; existing files and properties stay intact.

## Format 6: edit times and additive schema 4

[example-v6.coffeeos](fixtures/example-v6.coffeeos) holds records with known and unknown
edit times; the earlier examples remain unchanged.

New database snapshots use format 6 and `data_schema_version: 4`. Format 6 keeps format 5's
encoding contract exactly. Schema 4 keeps every schema 3 column and appends one nullable
column to **both** tables: `updated_at`, logical type `timestamp_us_utc`, no unit. It is the
UTC instant of the user's last edit, stored like `created_at` and validated to years
0001–9999. NULL means unknown. Staging also accepts the older nested shapes; the two tables
must belong to the same schema, and it must match the manifest. Older readers reject format 6.
Retained recoveries without the column still package as formats 1–5.

Adding or editing a record sets `updated_at` in the same transaction, and so does archiving
or unarchiving a bean. Photo conversion, other automatic work and a save that changes nothing
do not. A new value is the device time, or one microsecond after the record's previous value
if that is later.

**Known limit:** an edit time never passes the last valid instant of year 9999, so that its
backup stays importable. Only an imported time can be that late. Later edits of such a record
keep the same time, so a merge with an older version of it treats them as equal and keeps the
version on the device.

Separate-table CSV/Parquet exports gain `updated_at`; the combined file gains
`bean_updated_at` after `bean_archived_at` and the session's `updated_at` at the end. All are
optional on import. To import values changed outside CoffeeOS, set a later `updated_at` or
choose **Override with backup**.

Internal database schema v5 adds both columns while accepting existing v1–v4 storage. It
follows format 5's upgrade procedure: `schema-v4-before-edit-time` retains an immutable copy
of the original tables. If an earlier attempt failed and records were saved in the previous
release since, the first copy stays and another is added under
`schema-v4-before-edit-time:<random UUID>`; unchanged retries add none. The same check covers
the older recovery keys pending in that upgrade. Every pending copy is stored before the first `ALTER`, and all
missing columns of both tables are added in one transaction with a checkpoint directly after
it. The copies are internal: the app has no control to open them. Existing records keep an unknown edit time. Storage identities are unchanged.

Content hashes keep omitting optional all-null columns, so upgrading alone keeps the
fingerprint and uploads no new Drive backup. The one exception is older than this format: a
direct upgrade from a release before WebP photos converts saved JPEGs, which changes the
fingerprint, so the next sync uploads one new backup. Once any record has a known edit time,
`coffeeos-content-v4` includes `updated_at` of each table that has one, together with the
other optional columns in use. Drive publishes it under the additive `contentSha256V4`
property.

### Merge rule

One definition (`planMerge` in `src/db.ts`) decides for previews, for the check that a preview
is still current, and for merges of archives, CSV, Parquet, combined files and Drive backups.
Beans and sessions are decided separately, each whole record at once. With **Keep latest
changes**, the default:

| This device's edit time | Backup's edit time | Result where the records differ |
| --- | --- | --- |
| known | known | The later one wins. If equal, this device's record stays. |
| known | unknown | This device's record stays. |
| unknown | known | The backup's record wins. |
| unknown | unknown | This device's record stays. A bean here without any photo takes the backup's usable photo. |

A usable photo is one the browser can decode. Both photo columns describe one photo, so only
the one the app shows counts: the WebP if there is one, otherwise the JPEG. If that one cannot
be decoded, nothing is added, not even a JPEG saved behind a WebP: the app did not show it,
and it could keep out a good photo from another backup. The backup file still has it. If the decoder itself fails, the photo is
not added either, nothing is marked as damaged, and a later import can add it; the review and
the result say so. Override and Replace need no such check and never wait for the decoder. If all compared
fields match, the record is unchanged and keeps the later known edit time. A file without the
column has unknown edit times.

**Override with backup** takes the backup's version of every differing record, even an older
one. The record then counts as edited at that moment, so a later merge does not undo the
decision. Both photo columns describe one photo: if a file has either, a bean without a photo
in it loses its photo, and a JPEG from before WebP replaces the current WebP. Other fields the
file has no column for stay, such as archived state, and photos for a file without any photo
column.

With either choice, records that exist only in the backup are added with their own edit time,
and records that exist only on this device stay. Repeating a merge changes nothing. An
archive or Drive merge that overwrites anything keeps an immutable recovery copy first, and an
override keeps one before any change, for every file type. If the copy cannot be saved,
nothing is imported. **Replacement** ignores the rule and restores exactly what the backup
holds, edit times included.
