# Contributing to PromptShelf

Thanks for contributing to PromptShelf.

Found a security vulnerability? Do not open a public issue or PR; report it privately as described in [`SECURITY.md`](./SECURITY.md).

## Open-Source Boundary

This repository owns the **MIT-licensed open-source core**:

- `packages/core`: prompt & skill domain schema, variable renderer, and `SKILL.md` compiler
- `packages/cloud-contract`: wire contracts shared with hosted services and external clients
- `catalog/`: attribution-verified seed prompts and skills

Hosted web application UI, user authentication, billing, social-link ingestion workers, and cloud deployment manifests belong to the private `promptshelf-cloud` service and must **not** be submitted to this repository.

## Local Setup

Use Node.js 24 or later, the pnpm version pinned in `package.json`, and [Gitleaks](https://github.com/gitleaks/gitleaks#installing) (commands verified with 8.30.1). From the repository root, run the [branch history scan](#scan-the-branch-history) before installing dependencies. If you already have local changes to commit, stage them and run the [staged changes scan](#scan-staged-changes) as well.

```bash
pnpm install --frozen-lockfile
```

## Checks Before Opening a PR

Run the full verification suite locally before pushing a change or opening a pull request. The repository does not run GitHub CI. Stop if any command fails.

```bash
pnpm typecheck &&
pnpm lint &&
pnpm format:check &&
pnpm check:context &&
pnpm test &&
pnpm build &&
pnpm validate:catalog &&
pnpm check:pack
```

`pnpm install` also installs Git hooks through [husky](https://typicode.github.io/husky/): `pre-commit` runs `pnpm format:check && pnpm lint`, and `pre-push` runs `pnpm check:context && pnpm test`.

Every behavior change or bug fix must follow Test-First (Red → Green → Refactor): add a test that fails without your change first, then implement the minimal fix.

### Scan staged changes

From the repository root, stage exactly what you intend to commit and run:

```bash
gitleaks git --pre-commit --staged --redact=100 --exit-code=2 --config .gitleaks.toml .
```

Commit only if the scan exits with status 0. If the staged changes change, scan them again.

### Scan the branch history

Check out the branch to scan. Before installing dependencies on a new checkout and after committing the final changes, scan the full history reachable from that branch, including changes introduced by merge commits:

```bash
test "$(git rev-parse --is-shallow-repository)" = false &&
  gitleaks git --redact=100 --exit-code=2 --config .gitleaks.toml --log-opts='--diff-merges=first-parent HEAD' .
```

Push only after this scan exits with status 0. Scan each branch separately if pushing more than one. A shallow checkout, missing tool, scan error, or finding stops the process; status 2 with a finding means Gitleaks detected a secret. Do not publish raw findings or secret values.

## Portrait, Attribution & Upstream Rights Policy

When contributing entries under `catalog/entries/`:

1. **Identity & Portrait Safety**: Never commit personal selfies or third-party likenesses without explicit, verifiable consent.
2. **Creator Attribution**: Always populate `attribution.authorHandle`, `attribution.sourcePlatform`, and `attribution.licenseNote`. Do not strip provenance from Threads or Instagram creators.
3. **Preservation Locks**: Every `portrait-retouch` entry must include explicit `preservationLocks` protecting facial structure and natural skin texture.
4. **No Mechanical Copying**: Do not copy proprietary prompt packs or upstream skill repositories whose licenses forbid redistribution under MIT.

## Pull Requests

Complete every section of [`.github/pull_request_template.md`](./pull_request_template.md), including **ELI5**, **Visual Proof** (or `N/A` with reason), **Risk & Rollback**, **AI Disclosure**, and the **Upstream & Portrait Rights Boundary** checklist.

Record the checked commit and the local verification results, including both secret scans. Before merging, maintainers confirm the checks and independent review cover the exact changes being merged and that required findings are resolved. If the changes differ after an update or merge preparation, rerun the affected checks and review before merging.
