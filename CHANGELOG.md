# Changelog

Every notable change to Full is listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-11-30

### Added

- Commands: `/full-skills`, `/full-auto`, `/full-skill-names` and `/full-creator`.
- Skills: `full-verify` and `full-finder`.
- Core principles added to every session by a session-start hook.
- The Skill Card: one standard set of fields for every skill.
- Two test cases per skill, in the format `claude plugin eval` reads.
- `scripts/catalog.mjs`, which checks every Skill Card and generates the catalog.
- Continuous integration that checks the cards and validates the plugin on every pull request.
