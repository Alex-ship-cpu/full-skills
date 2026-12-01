# Full task

Goal: Add a slugify helper to utils.js
Mode: adaptive (/full-auto)
Project: Node.js script, no framework
Started: 2026-11-28
Updated: 2026-11-28

## Plan

| # | Phase | Skill | Why | Confidence | Status |
|---|---|---|---|---|---|
| 1 | understand | directly | read before changing anything | high | done |
| 2 | build | directly | feature: "add" | high | done |
| 3 | verify | full-verify | always after building: done means verified | high | pending |

Status is pending, in progress, done, or skipped with the reason, such as "skipped: no UI".

## Decisions

- Strip accents before replacing other characters, so "Café" becomes "cafe" and not "caf"

## Evidence

Only checks that ran in this session, with their real result.

- None yet

## Remaining

- Run utils.test.js and report the result
