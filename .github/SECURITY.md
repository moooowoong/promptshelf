# Security & Rights Takedown Policy

## Reporting a Security Vulnerability

**Please do not report security vulnerabilities through public GitHub issues, pull requests, or discussions.**

Report them privately through GitHub Security Advisories instead:
**Security → Report a vulnerability** in the GitHub repository interface (enable Private Vulnerability Reporting in repository settings when publishing to GitHub).
Only you and the maintainers can see the report.

Please include:

- The affected package or component (`@promptshelf/core`, `@promptshelf/cloud-contract`, `catalog/`, or repository checks)
- Exact commit SHA or version and Node.js / OS version
- Minimal reproduction steps or proof-of-concept payload
- Impact assessment: what boundary is crossed and what preconditions an attacker requires

## Portrait Rights & Copyright Takedown Requests

If you believe a catalog entry infringes your copyright or likeness rights, submit a private report via GitHub Security Advisories or open a takedown notice referencing the entry `slug` and original authorship evidence. Confirmed entries are removed from `catalog/entries/` and propagated to downstream consumers via `CatalogSyncBatch.removedSlugs`.

## Scope

PromptShelf parses untrusted community prompt templates, compiles `SKILL.md` agent instructions, and validates wire payloads exchanged with hosted web services. In-scope security issues include:

- Prompt or YAML frontmatter injection escaping `name`/`description` boundaries in generated `SKILL.md` files
- Malicious tool/command execution instructions smuggled into `catalog/entries/`
- Path traversal, symlink escape, or arbitrary file access in catalog discovery and validation scripts
- Schema validation bypasses in `@promptshelf/cloud-contract` allowing malformed hostnames, userinfo spoofing, or cross-state field pollution
- Supply-chain vulnerabilities or secret exposure in repository automation

Run the [local secret scans](./CONTRIBUTING.md#scan-staged-changes) before committing or pushing changes. Use the private reporting channel for security issues; never paste secret values into public reports.

Out of scope: vulnerabilities in third-party model providers, user-operated agent CLIs, or the separately hosted `promptshelf-cloud` web infrastructure (such as server-side redirect SSRF or session auth) unless caused by a flaw in `@promptshelf/cloud-contract` or `@promptshelf/core`.

## Supported Versions

Security fixes land on `main` and ship in the next release. Please verify reproduction against `main` before reporting.
