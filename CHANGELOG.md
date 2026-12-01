# Changelog

Every notable change to Full is listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-01

### Added

- A router, `scripts/route.mjs`. It finds the stack from the project's files, turns the task's words into phases, and picks the skill for each step with a reason, a risk level and a confidence. The same task in the same project always gets the same plan. Its rules live in `routing.json`, and `routing.md` explains them in plain words for when Node.js isn't available.
- Two distinct modes. `/full-skills` is strict: every phase in a fixed order, each closed by a gate before the next starts, and every skipped phase written down with its reason. `/full-auto` is adaptive: only the phases the task needs.
- A task manifest, `.claude/full-task.md`, that holds the goal, the plan, the decisions, the evidence and what's left, so a new session can pick up the work.
- Four Skill Card fields, `applies-to`, `tags`, `risk` and `conflicts-with`, and a "Done when" section that strict mode uses as the phase's gate.
- Tests for the router, the checker and the session hook (`npm test`), and continuous integration that runs them on Linux, Windows and macOS.

### Changed

- The checker now rejects dependency cycles, one-sided or unknown conflicts, tags and stacks the router doesn't know, and test cases that `claude plugin eval` couldn't load or that check nothing: a `schema_version` without quotes, a case name that doesn't match its folder, graders without their settings block, placeholder graders, and input files that are listed but missing.
- `full-verify` is always on. A project's selection in `.claude/full.json` can't turn it off, and the skills a selected skill depends on stay on too.
- `registry.md` is now generated in full from the Skill Cards and `routing.json`, and lists Anthropic's frontend-design skill next to impeccable for design work.
- The repo moved to [github.com/Fady-3m/full-skills](https://github.com/Fady-3m/full-skills). Install with `/plugin marketplace add Fady-3m/full-skills`; the old address redirects for now.
- `full-finder` moved from the plan phase to setup, with risk high, since it installs code from the internet, and only with the user's yes.

### Fixed

- The marketingskills install command named a skill that no longer exists (`page-cro`).

## [0.1.0] - 2026-11-30

### Added

- Commands: `/full-skills`, `/full-auto`, `/full-skill-names` and `/full-creator`.
- Skills: `full-verify` and `full-finder`.
- Core principles added to every session by a session-start hook.
- The Skill Card: one standard set of fields for every skill.
- Two test cases per skill, in the format `claude plugin eval` reads.
- `scripts/catalog.mjs`, which checks every Skill Card and generates the catalog.
- Continuous integration that checks the cards and validates the plugin on every pull request.
