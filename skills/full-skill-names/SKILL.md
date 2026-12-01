---
name: full-skill-names
description: Lists every skill you have and lets you choose which ones Full uses. Covers the Full pack, the user's own skills and anything else installed, grouped by purpose, and the user can keep "full" to use them all. Use when the user types /full-skill-names or asks what skills they have, to show their skills, or which skills Claude can use.
license: MIT
compatibility: Claude Code, installed as the Full plugin
metadata:
  version: "0.2.0"
  phase: setup
  priority: core
  status: beta
  depends-on: none
  applies-to: any
  tags: none
  risk: medium
  conflicts-with: none
  author: Alex-ship-cpu
---

# /full-skill-names

## Capabilities

- Lists every installed skill, grouped by purpose
- Marks each skill as active, installed or not installed
- Shows install commands for recommended skills that are missing
- Saves the project's active set to `.claude/full.json`

## 1. Collect, without loading skill bodies

- The skill listing already in your context: every installed skill with its description. This is the truth about what is installed.
- `${CLAUDE_PLUGIN_ROOT}/registry.md`: the Full pack and the recommended external skills.
- `${CLAUDE_PLUGIN_DATA}/my-skills.md`: skills the user added, if the file exists.
- `${CLAUDE_PROJECT_DIR}/.claude/full.json`: the current selection for this project, if it exists. No file means everything is active.

## 2. Show

Group by purpose: Orchestration, Build, Design, Verify, Ship and marketing, Files and docs, Other. One line per skill, in your own words, not the description pasted:

`skill-name`: what it's for [active | installed | not installed]

For a recommended skill that isn't installed, add its install command from the registry.

## 3. Let the user choose

If the user already said which skills to keep, skip the question. Otherwise ask once: keep **full** (every skill), or pick some? Accept free text such as "design and verify only", "full" or "drop marketing".

Save the answer to `${CLAUDE_PROJECT_DIR}/.claude/full.json`, creating the `.claude` folder if needed:

```json
{ "mode": "selected", "skills": ["full-verify", "impeccable"], "updated": "2026-11-30" }
```

or `{ "mode": "full" }`, with today's date in place of the example. Read the file back, then confirm in one line. /full-skills and /full-auto follow this choice in this project.

Two kinds of skill stay on whatever the user picks, and the confirmation says so when it applies:

- **full-verify** is always on, because Full's rule that "done means verified" depends on it.
- **Dependencies**: a skill that a chosen skill needs (its `depends-on` in the registry) stays on too. Choosing /full-auto keeps full-verify on, for example.

## Done when

- The user saw every installed skill, grouped, with its state
- A choice, when the user made one, is saved in `.claude/full.json` and was read back
- The user knows which skills stay on regardless, and why
