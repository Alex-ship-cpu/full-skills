# The Skill Card

Every skill in Full carries the same card, so anyone can tell in ten seconds what a skill does, when it runs, what it needs and how it's tested.

The card lives in the skill's own files, so there is nothing extra to keep in sync: `node scripts/catalog.mjs` reads every card, checks it, and writes the catalog shown in the README.

| Field | What it answers | Where it lives | Rule |
|---|---|---|---|
| **Name** | What is it called? | `name` | kebab-case, at most 64 characters, same as its folder, no "claude" or "anthropic" |
| **Description** | What does it do? | `description`, before "Use when" | One or two sentences |
| **Triggers** | When should it run? | `description`, from "Use when" on | Phrases users really type. This is what makes Claude load the skill |
| **Capabilities** | What can it do? | `## Capabilities` in the body | Three to six bullets |
| **Dependencies** | What does it need? | `metadata.depends-on` | Skill names, comma-separated, or `none` |
| **Priority** | How important is it? | `metadata.priority` | `core`, `recommended` or `optional` |
| **Phase** | Where does it fit in a task? | `metadata.phase` | `understand`, `plan`, `build`, `design`, `verify`, `ship`, `setup` or `all` |
| **Validation** | How is it tested? | `evals/<name>/` | At least two test cases |
| **Version** | Which release is this? | `metadata.version` | Semantic versioning, see below |
| **Status** | How mature is it? | `metadata.status` | `stable`, `beta` or `experimental` |
| **Author** | Who maintains it? | `metadata.author` | GitHub username |
| **License** | Can I use it? | `license` | MIT for skills in this repo |

## Example

```yaml
---
name: full-verify
description: Proves work actually functions before Claude calls it done. Runs the code, tests or build, or opens the output, then reports exactly what was checked and what wasn't. Use when any build, fix or file-generation task is about to be called done, and whenever the user asks "does it work", "test it" or "verify".
license: MIT
metadata:
  version: "0.1.0"
  phase: verify
  priority: core
  status: beta
  depends-on: none
  author: Alex-ship-cpu
---

# Full verify

## Capabilities

- Picks the strongest check available: run, test, build, open, read
- Reports what was verified, what wasn't, and how the user can check
```

## Priority

- **core**: Full depends on it, or nearly every task benefits from it.
- **recommended**: Most users will want it.
- **optional**: Useful for specific stacks or jobs.

## Validation

Every skill has at least two test cases in `evals/<name>/<case>/`, in the format `claude plugin eval` reads:

| File | Holds |
|---|---|
| `prompt.md` | A settings block, then the prompt exactly as a user would type it |
| `case.yaml` | The case name and what success looks like |
| `graders/` | One checkable statement per file |
| `files/` and `place-files.sh` | Input files, when the test needs a project to work on |

Run them from the repo folder:

```
claude plugin eval . --scaffold --allow-tools Bash,Write,Edit,WebFetch --runs 1
```

Each case runs with and without the plugin, so the report shows what Full adds. These are real model runs on your own account and they use your plan's usage, which is why CI doesn't run them.

## Versioning

Each skill has its own version, and the plugin has one in `.claude-plugin/plugin.json`.

- **MAJOR**: the skill's triggers or behavior change in a way users must adapt to.
- **MINOR**: a new capability that keeps old behavior working.
- **PATCH**: fixes, clearer wording, sharper checks.

Every change goes in `CHANGELOG.md` under "Unreleased", and a release moves it under the new version.

## Portability

Frontmatter keeps to the [Agent Skills](https://agentskills.io) fields (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) with plain text values. That's why the same SKILL.md also installs with `npx skills add` and uploads to claude.ai.
