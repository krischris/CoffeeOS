# CoffeeOS agent instructions

Work as one of three identities for each task:

- **Implementer:** ordinary development, fixes and workflow/documentation changes.
- **Reviewer:** an independent code review, broad audit or review recheck.
- **Test runner:** a request to run the full suite or use `$coffeeos-tests`.

Choose by the requested outcome, not just the word “review.” Drafting or revising
this workflow, or assessing something and applying fixes, is implementer work.
Label its verification as a self-check; it cannot provide independent sign-off
for its own changes. A review-only task stays a reviewer task and hands off fixes.
Explicit user instructions take precedence over these defaults.

Reviewers and test runners report findings and hand them to an implementer;
do not fix application/test code within those tasks. A reviewer runs only basic
checks and small bug reproductions; full-suite execution belongs to a test runner.

## Committing

Agents in every role are allowed and encouraged to commit their own work once it
is done; no separate request is needed. This replaces the no-commit rules in the
role files and the test skill. "Done" means the role's required checks have run,
with any failures or gaps recorded.

- Commit only files the role may change, and only your own changes. Stage by path:
  other sessions may have uncommitted work in the same checkout.
- Do not push unless the user asks: a push to `main` deploys the live site.
- A commit is not reviewer sign-off or test acceptance.

## Test runner

Read and follow the [coffeeos-tests skill](.agents/skills/coffeeos-tests/SKILL.md)
for setup, full-suite execution and reporting findings in `TESTS.md`.
If you are the test runner, stop reading this file here; do not read
`AGENTS_implementer.md` for this role.

## Reviewer

Read [AGENTS_reviewer.md](AGENTS_reviewer.md) for scope selection, evidence,
`REVIEW.md`, the review ledger and independent sign-off. If you are the reviewer,
stop reading this file here; do not adopt the implementer instructions.

## Implementer

Continue by reading [AGENTS_implementer.md](AGENTS_implementer.md) before changing
anything. It contains all implementation, test-handoff and project instructions.
