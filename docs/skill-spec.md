# The Skill Card

Every skill in Full carries the same card, so anyone can tell in ten seconds what a skill does, when it runs, what it needs, how risky it is and how it's tested.

The card lives in the skill's own files, so there is nothing extra to keep in sync: `node scripts/catalog.mjs` reads every card, checks it, and writes the catalog shown in the README.

| Field | What it answers | Where it lives | Rule |
|---|---|---|---|
| **Name** | What is it called? | `name` | kebab-case, at most 64 characters, same as its folder, no "claude" or "anthropic" |
| **Description** | What does it do? | `description`, before "Use when" | One or two sentences |
| **Triggers** | When should it run? | `description`, from "Use when" on | Phrases users really type. This is what makes Claude load the skill |
| **Capabilities** | What can it do? | `## Capabilities` in the body | Two to six bullets |
| **Done when** | How does it know it finished? | `## Done when` in the body | Checks that prove the job is done. Strict mode uses them as the phase's gate |
| **Dependencies** | What does it need? | `metadata.depends-on` | Skill names, comma-separated, or `none`. No cycles |
| **Conflicts** | What must never run with it? | `metadata.conflicts-with` | Skill names, or `none`. Both skills list each other |
| **Applies to** | Which projects is it for? | `metadata.applies-to` | `any`, or stacks from [routing.md](../routing.md), such as `fivem` |
| **Tags** | Which kinds of task does it serve? | `metadata.tags` | Tags from [routing.md](../routing.md), such as `docs`, or `none` to run on every step of its phase |
| **Risk** | How careful must Claude be? | `metadata.risk` | `low`, `medium` or `high`, see below |
| **Priority** | How important is it? | `metadata.priority` | `core`, `recommended` or `optional` |
| **Phase** | Where does it fit in a task? | `metadata.phase` | `understand`, `plan`, `build`, `design`, `verify`, `ship`, `setup` or `all` |
| **Validation** | How is it tested? | `evals/<name>/` | At least two test cases, see below |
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
  version: "0.2.0"
  phase: verify
  priority: core
  status: beta
  depends-on: none
  applies-to: any
  tags: none
  risk: medium
  conflicts-with: none
  author: Alex-ship-cpu
---

# Full verify

## Capabilities

- Picks the strongest check available: run, test, build, open, read
- Reports what was verified, what wasn't, and how the user can check

## Done when

- Every claim under Verified comes from a check that ran in this session
- Every failed check was fixed and run again, or is reported as a failure
```

## How the router uses the card

The router, `scripts/route.mjs`, plans each task from the cards and from the rules in `routing.json` (explained in [routing.md](../routing.md)):

- A skill is a candidate for a step when its **phase** matches and its **applies-to** fits the project's stack. `setup` and `all` skills never run as a step: people run them by name.
- Skills whose **tags** match the task come first, and skills made for the detected stack beat general ones. With `tags: none`, a skill is a general one for its phase.
- A chosen skill brings its **dependencies** along, and a skill that **conflicts** with a chosen one is left out.
- A step's **risk** is the highest of its phase and its skills.

## Priority

- **core**: Full depends on it, or nearly every task benefits from it.
- **recommended**: Most users will want it.
- **optional**: Useful for specific stacks or jobs.

## Risk

- **low**: reads and advises; changes nothing.
- **medium**: changes files in the project, or Full's own settings.
- **high**: acts outside the project or can't be undone: deploying, publishing, sending, deleting, paying, installing code. Full waits for the user's yes before every high-risk step.

## Validation

Every skill has at least two test cases in `evals/<name>/<case>/`, in the format `claude plugin eval` reads:

| File | Holds |
|---|---|
| `prompt.md` | A settings block (`tags`, `max_turns`, `timeout_seconds`, `allowed_tools`), then the prompt exactly as a user would type it |
| `case.yaml` | `schema_version: "1.1"`, the case's name and what success looks like |
| `graders/NN-few-words.md` | One checkable statement per file, under a block with `type`, `focus` and `weight` |
| `files/` and `place-files.sh` | Input files, when the test needs a project to work on |

The checker loads each case the way `claude plugin eval` does, and also rejects cases that would check nothing:

- a `schema_version` without quotes, which reads as a number and stops the case from loading
- a `name` that doesn't match the folder, or an unknown setting in `prompt.md`
- `tags` in `prompt.md` that don't include the skill
- a grader without its block on top, which would be silently ignored, or the placeholder grader
- a `files/` folder without `place-files.sh`, or an input file that's listed but missing

Run the cases from the repo folder:

```
claude plugin eval . --scaffold --allow-tools Bash,Write,Edit,WebFetch --runs 1
```

Each case runs with and without the plugin, so the report shows what Full adds. These are real model runs on your own account and they use your plan's usage, which is why CI checks the cases but doesn't run them.

## Versioning

Each skill has its own version, and the plugin has one in `.claude-plugin/plugin.json`.

- **MAJOR**: the skill's triggers or behavior change in a way users must adapt to.
- **MINOR**: a new capability that keeps old behavior working.
- **PATCH**: fixes, clearer wording, sharper checks.

Every change goes in `CHANGELOG.md` under "Unreleased", and a release moves it under the new version.

## Portability

Frontmatter keeps to the [Agent Skills](https://agentskills.io) fields (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) with plain text values. That's why the same SKILL.md also installs with `npx skills add` and uploads to claude.ai.
