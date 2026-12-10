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

Install Node.js 24+ and `pnpm` 11+.

```bash
pnpm install
```

## Checks Before Opening a PR

Run the full verification suite locally before opening a pull request:

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm check:context
pnpm test
pnpm build
pnpm validate:catalog
pnpm check:pack
```

`pnpm install` also installs Git hooks through [husky](https://typicode.github.io/husky/): `pre-commit` runs `pnpm format:check && pnpm lint`, and `pre-push` runs `pnpm check:context && pnpm test`.

Every behavior change or bug fix must follow Test-First (Red → Green → Refactor): add a test that fails without your change first, then implement the minimal fix.

## Portrait, Attribution & Upstream Rights Policy

When contributing entries under `catalog/entries/`:

1. **Identity & Portrait Safety**: Never commit personal selfies or third-party likenesses without explicit, verifiable consent.
2. **Creator Attribution**: Always populate `attribution.authorHandle`, `attribution.sourcePlatform`, and `attribution.licenseNote`. Do not strip provenance from Threads or Instagram creators.
3. **Preservation Locks**: Every `portrait-retouch` entry must include explicit `preservationLocks` protecting facial structure and natural skin texture.
4. **No Mechanical Copying**: Do not copy proprietary prompt packs or upstream skill repositories whose licenses forbid redistribution under MIT.

## Pull Requests

Complete every section of [`.github/pull_request_template.md`](./pull_request_template.md), including **ELI5**, **Visual Proof** (or `N/A` with reason), **Risk & Rollback**, **AI Disclosure**, and the **Upstream & Portrait Rights Boundary** checklist.
