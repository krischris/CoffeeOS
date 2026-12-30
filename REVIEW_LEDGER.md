# CoffeeOS review ledger

The reviewer owns review events in this ledger. Record actual inspection only,
including partial work with its exact inspected subset and remaining gaps.
Coverage records inspection, not absence of bugs. Preserve previous endpoints,
findings and decisions; append follow-up/correction events rather than replacing
them. Update report links when archiving `REVIEW.md`; carry unresolved finding IDs
and source links into the new report. Never add a planned range as reviewed.

For ordinary ranges, **base is exclusive and head is inclusive**. `ROOT` includes
the first commit, `ffceed36cfcb9f1086195b6dfc9f62dc7593fa97`. Store full SHAs.
Only independent, complete, contiguous committed range reviews (plus the existing
legacy inference) advance the last covered head. Findings may remain open on an
inspected range. Snapshot audits, working-tree observations, self-checks and scoped
rechecks do not extend that boundary. Check ancestry against the candidate and
account for all merged work; another branch's endpoint is not automatically usable.

For each new row record event ID/date/reviewer, kind and completeness in the event
and scope columns, full base/head SHAs when applicable, disposition and a report
link. Use `—` for a non-range base. A dirty target needs its snapshot fingerprint
in the linked report; its HEAD alone is not the reviewed content. Separate any
committed coverage established in the same task from provisional dirty results.
A sign-off names its exact committed target and scope in the report; it is neither
full-suite acceptance nor deployment approval. Missing coverage remains a gap,
even when a later fix is signed off.

| Review/event | Base (exclusive) | Head (inclusive) | Coverage/scope | Decision/sign-off | Evidence |
| --- | --- | --- | --- | --- | --- |
| LEGACY-20261029 (imported 2026-10-30) | ROOT | deaa0d068a927db543707f394f1cea263f4102fe | Inferred legacy; beginning through Stage 52 offline completion | Historical fixes and desktop acceptance recorded; independent sign-off not inferred | [Original review](docs/code-review-2026-10-28.md), [follow-up review](docs/remediation-followup-review-2026-10-28.md), [updated handover](docs/remediation-handover-2026-10-28.md) |
| REV-20261129-01 · 2026-11-29 · Codex (GPT-6) | 1c1bfccc2a8de4e7a49a9b9669e5dd0a8971df2e | 4de96eae8b4f74c6e7664b0232caaa6581ac92db | Independent committed range, complete for the single requested bean archive commit. A 13-commit gap follows the legacy boundary. | Changes requested, five open findings, sign-off withheld | [Review](docs/reviews/REV-20261129-01.md) |
| REV-20261230-01 · 2026-12-30 · Claude (Opus 5.6) | — | 3aab8951389db09f99f15ef59760f37aae226622 | Independent snapshot audit of storage, startup, backups and import/export, complete for that scope. Also a scoped recheck of REV-20261129-01-F1, F4, F5. | Changes requested, five findings; rechecked findings resolved; no sign-off | [Report](docs/reviews/REV-20261230-01.md), [handoff](REVIEW.md) |
| REV-20261230-02 · 2026-12-30 · Claude (Opus 5.6) | — | 3aab8951389db09f99f15ef59760f37aae226622 | Independent snapshot audit of Drive, authorization, offline/updates, build, deployment and harness; partial for `db.ts` and the Drive/offline tests. | Changes requested, seven findings; no sign-off | [Report](docs/reviews/REV-20261230-02.md), [handoff](REVIEW.md) |
| REV-20261230-03 · 2026-12-30 · Claude (Opus 5.6) | — | 3aab8951389db09f99f15ef59760f37aae226622 | Independent snapshot audit of UI views and state, without a browser; tests read only in part. Also a scoped recheck of REV-20261129-01-F2, F3. | Changes requested, seven findings; rechecked findings resolved; no sign-off | [Report](docs/reviews/REV-20261230-03.md), [handoff](REVIEW.md) |
| REV-20261230-04 · 2026-12-30 · Claude (Opus 5.6) | 3aab8951389db09f99f15ef59760f37aae226622 | 2b45513a676e05de2df430eb82af9cf5815e65b7 | Independent committed range, complete by code trace and Node probes. Also a recheck of 18 findings. The gap after the legacy boundary remains, so this does not advance contiguous coverage. | No new findings; 18 resolved; signed off without Safari evidence | [Report](docs/reviews/REV-20261230-04.md) |
| REV-20261230-04 follow-up · 2026-12-30 · Claude (Opus 5.6) | 2b45513a676e05de2df430eb82af9cf5815e65b7 | 2e626bd3878e9d8f820ed36d6295cdac613eb095 | Independent committed range, complete; partial simulation of the replace operation. | F1 found at c79bd75, resolved at 2e626bd; signed off without Safari evidence | [Report](docs/reviews/REV-20261230-04.md) |
| REV-20261230-05 · 2026-12-30 · Claude (Opus 5.6) | 7f3878ae56cd88de7767f935277d6c5932fbb317 | 7ae5e1c0b92f3ff56c965154c0b1049fbf8abec3 | Independent committed range (Stage 80), reviewed at baeb45e and rechecked at c059695 and 7ae5e1c. No browser run. The earlier coverage gap remains. | Two P3 findings, resolved; signed off without Safari evidence | [Report](docs/reviews/REV-20261230-05.md) |
| REV-20261230-06 · 2026-12-30 · Codex (GPT-6.3 Astra) | 7f3878ae56cd88de7767f935277d6c5932fbb317 | 7ae5e1c0b92f3ff56c965154c0b1049fbf8abec3 | Independent committed range (Stage 80), reviewed at baeb45e and rechecked at c059695 and 7ae5e1c. No browser run. The earlier coverage gap remains. | Nine findings: seven resolved, two accepted; signed off without Safari evidence | [Report](docs/reviews/REV-20261230-06.md) |
| Firefox stall fix · 2026-12-30 · Claude (Opus 5.6) | ac68d714d042998c62ff20b7c42406a4651d613b | 76962df57799831daaff52ed6519daf3c7ac3550 | Independent review of one test-only commit (Stage 81), from code and logs. The earlier coverage gap remains. | No blocking findings; signed off | [Review](REVIEW.md) |

## Legacy boundary evidence

The initial workflow draft records user authorization for eager, right-inclusive
inference for older work; this revision preserves that baseline. The original
review identifies base `35ab417`; the follow-up covers its remediation and the
Stage 47 legacy-text/pointer issues. The handover continues through **Stage 52,
completed 2026-10-29**, explicitly describing verified offline reopening, shell
integrity, failure preservation and populated upgrades. Its filename retains the
older October 28 date; its latest contents establish the later feature boundary.

`git log --format='%H %cI %s' -- docs/remediation-handover-2026-10-28.md`
maps that last update to `deaa0d068a927db543707f394f1cea263f4102fe`, committed
**2026-10-29T07:04:27+01:00** (`offline mode`). The stored Git committer timestamp
is the commit metadata used for the comparison; a live GitHub API fetch was
unavailable during import. Include that commit and all its ancestors. Its immediate
successor introduces WebP/photo work absent from the handover, so the content
narrows a date-only end-of-day cutoff to the offline completion commit.

This is a one-time historical inference used as a starting boundary, not evidence
that every ancestral commit was independently inspected, that Stage 52 received a
new independent review, or that remaining device/live-service gaps passed. Do not
extend this inference using timestamps or implementation handovers. Future rows
must identify actual inspected ranges, report links, reviewer/date and findings
or recheck decisions. See [reviewer instructions](AGENTS_reviewer.md).
