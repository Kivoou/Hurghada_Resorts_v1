# ADR-0014 — Automated integration into main, no pull requests

**Status:** accepted (2026-12-08) · supersedes the PR-based flow of the restructuring (`CLAUDE.md` before this ADR)

## Context
The owner works from Claude Code on an iPhone (cloud chats), not from a computer, and wants no manual
step between a finished chat and the live dashboard: no pull requests, no merging, no branch housekeeping.
Cloud chats can only push to their own `claude/*` branch. Ratings fetches also ran in three GitHub Actions
workflows whose Tripadvisor call ledger lived on a separate branch (`ta-ledger`), the root cause of
finding Q-01 (budget bypass). Dependabot and the PR template assumed pull requests.

## Decision
1. **Integrate** (`.github/workflows/integrate.yml`) runs on every push to `claude/**`: the full quality
   gate (job `test`, shared composite action `.github/actions/checks`), then `scripts/integrate.sh`:
   - main is an ancestor → **fast-forward main to the tested commit itself**, delete the branch;
   - main moved on → merge main into the branch, rebuild generated files (`npm run data`, incl. the
     data-quality gate), push the branch → a new run tests the merge result and fast-forwards;
   - conflict in a source file → red run, nothing pushed; the chat merges main and pushes again.
2. **Deploy** (`.github/workflows/deploy.yml`) runs when main moves: quality gate again, GitHub Pages,
   then deletes `claude/*` branches contained in main and the retired `ta-ledger` branch once main's
   ledger holds all its calls. `pages`/`id-token` permissions are scoped to the deploy job (Q-17).
3. The **ruleset on main stays unchanged** (no deletion, no force-push, required check `test`): main only
   ever points at a commit whose `test` check passed, because integration is a fast-forward to exactly
   that commit.
4. Pushes to main use a fine-grained token (`INTEGRATE_TOKEN`: this repository only, Contents + Workflows
   read/write, 1-year expiry), because pushes with the built-in token start no workflows and may not
   change workflow files. Integrate warns 30 days before it expires.
5. **API calls run only in chats** (the Claude environment's network secrets inject the keys); the three
   API workflows are removed. The call ledgers are merged by a git merge driver that takes the union of
   calls (`scripts/merge_ledger.mjs`, `.gitattributes`), so concurrent chats never lose a call.
6. Dependabot (opens PRs) and the PR template are removed. Dependency review moves to the monthly
   review in `docs/QUALITY_PLAN.md` §8 (`npm outdated`, `npm audit`).

## Consequences
- Zero manual steps after the one-time token setup; every green push is live within minutes.
- Every green push deploys, so a chat pushes only coherent, complete steps (`CLAUDE.md`).
- No human review before release. Mitigation: the automated gate (config, guard, lint, docs, 160+ unit
  tests, data-quality hard rules, reproducibility, 80 UI tests, build) runs twice (branch and main); a red
  run publishes nothing and the site stays on the last good version. Roll back by pushing a revert commit.
- Two chats spending API calls at the same time can, together, exceed a budget the ledger enforces per
  chat; the union merge records it but cannot prevent it. Rule: one API-spending chat at a time.
- The integration token is a credential with write access: scoped to this repository, expiring, stored
  only as an Actions secret.
- Verified before adoption on a scratch repository with a local remote: fast-forward, two diverged chats
  (ledger union, generated files rebuilt, merge re-tested), source conflict (refused, main untouched),
  quality-gate failure in the merge result (refused).
