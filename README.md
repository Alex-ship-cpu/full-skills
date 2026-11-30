<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
  <img alt="Full for Claude Code. Every task, through the right skills, in the right order: your task, understand, plan, build, design, verify, ship." src="docs/assets/banner-light.png" width="100%">
</picture>

<p>
  <a href="https://github.com/Alex-ship-cpu/full-skills/actions/workflows/validate.yml"><img alt="Validate" src="https://github.com/Alex-ship-cpu/full-skills/actions/workflows/validate.yml/badge.svg"></a>
  <a href="CHANGELOG.md"><img alt="Version 0.1.0" src="https://img.shields.io/badge/version-0.1.0-4A57E8"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-12A06A"></a>
  <a href="CONTRIBUTING.md"><img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-191C38"></a>
</p>

**Full is the conductor for your Claude Code skills.** You already have good ones: Claude Code's built-in skills, community packs, your own. Full makes Claude use the right one at every step of a task, in the right order, and nothing is called done until it's verified.

```
/plugin marketplace add Alex-ship-cpu/full-skills
/plugin install full@full-skills
```

Then, in any project:

```
/full-auto add a contact form with email validation
```

## Why Full

| Without Full | With Full |
|---|---|
| Installed skills sit unused, or the wrong one runs | `/full-auto` picks the right skill for every step |
| Steps happen in whatever order comes up | Every task goes understand → plan → build → design → verify → ship |
| "Done" before anything ran | `full-verify` runs the work and says what was and wasn't checked |
| You repeat "don't make it basic" every session | Five core principles load by themselves at the start of each session |

## Commands

| Command | What it does |
|---|---|
| `/full-auto [task]` | Reads your project, picks the skills itself, shows a short plan, then runs it |
| `/full-skills [task]` | Runs the task through every phase in order, loading each skill only when its phase arrives |
| `/full-skill-names` | Lists every skill you have, grouped by purpose, and lets you choose the active ones or keep "full" |
| `/full-creator` | Adds your own skill with a complete Skill Card, or sets the active skills |

If another plugin uses the same name, use the long form, such as `/full:full-auto`.

## Skills

<!-- catalog:start -->
| Skill | What it does | Priority | Version |
|---|---|---|---|
| [`/full-auto`](skills/full-auto/SKILL.md) | Lets Claude pick and chain the right skills for the current project on its own. | core | 0.1.0 |
| [`/full-skills`](skills/full-skills/SKILL.md) | Runs a task phase by phase, with the right skill at each step. | core | 0.1.0 |
| [`/full-verify`](skills/full-verify/SKILL.md) | Proves work actually functions before Claude calls it done. | core | 0.1.0 |
| [`/full-skill-names`](skills/full-skill-names/SKILL.md) | Lists every skill you have and lets you choose which ones Full uses. | core | 0.1.0 |
| [`/full-finder`](skills/full-finder/SKILL.md) | Finds, vets and installs a skill from skills.sh when nothing installed covers the task. | recommended | 0.1.0 |
| [`/full-creator`](skills/full-creator/SKILL.md) | Adds the user's own skill to their Full setup. | recommended | 0.1.0 |
<!-- catalog:end -->

Every skill carries a [Skill Card](docs/skill-spec.md): name, description, triggers, capabilities, dependencies, priority, phase, tests, version, status and author. This table is generated from the cards, so it is always current.

## Works with what you have

Full doesn't replace your skills. It conducts them.

| Source | Examples | Full uses them for |
|---|---|---|
| Built into Claude Code | `/verify`, `/run`, `/code-review`, `/security-review`, `/debug` | Verifying, reviewing and debugging |
| Community packs | [superpowers](https://github.com/obra/superpowers), [impeccable](https://github.com/pbakaus/impeccable), [marketingskills](https://github.com/coreyhaines31/marketingskills) | Planning and tests, design, launch |
| Your own | Anything in `~/.claude/skills`, or new skills from `/full-creator` | Whatever you built them for |

[registry.md](registry.md) lists each one with its phase and install command.

## How it works

```mermaid
flowchart LR
  T["Your task"] --> C["/full-auto or /full-skills"]
  C --> R["Registry + your project's choice"]
  R --> U["Understand"] --> P["Plan"] --> B["Build"] --> D["Design"] --> V["Verify"] --> S["Ship"]
```

1. Full reads the registry and your project's choice of skills (`.claude/full.json`).
2. It picks the most specific skill for each phase and skips phases the task doesn't need.
3. Each skill loads only when its phase starts.
4. Nothing is called done until `full-verify` has checked it.

A session-start hook adds Full's [core principles](hooks/core.md) to every session: never fake results, match the ask, true over pleasing, done means verified, best skill for the job.

## Choose skills per project

`/full-skill-names` saves your choice to `.claude/full.json` in the project. Commit it and your whole team works with the same skills.

```json
{ "mode": "selected", "skills": ["full-verify", "impeccable"] }
```

`{ "mode": "full" }`, or no file at all, means every skill is available.

## FAQ

**How is Full different from superpowers?**
superpowers is a development methodology with its own skills for planning, test-driven development and debugging. Full is a conductor: it sends each step of a task to the best skill you have, from any source, and holds every task to verification. superpowers is in Full's registry, so `/full-auto` can pick its skills when you have it installed.

**Does Full make Claude remember skills between sessions?**
No, and nothing can: every session starts fresh. Full keeps the cost low instead. At the start Claude sees only the skill descriptions (about 700 tokens, measured with `claude plugin details`) plus the core principles (about 300). A skill's full instructions, 600 to 900 tokens each, load only when its phase arrives, then stay for the rest of the session, and calling it again with the same input doesn't load them twice.

**Does it work on Windows and macOS?**
It's built to. The session hook only reads a file with `cat`, which exists in Git Bash and as an alias in PowerShell, and the catalog script is plain Node.js. So far it has been tested on Linux; if anything breaks on your system, open a bug report.

**Can I use it on claude.ai?**
The commands need the Claude Code plugin. `full-verify` and `full-finder` are plain skills: install them with `npx skills add Alex-ship-cpu/full-skills --skill full-verify -a claude-code`, or upload them as skills on claude.ai.

**How do I add my own skill?**
Run `/full-creator`. It drafts the skill with a complete Skill Card and saves it for one project, for all projects, or as a pull request here.

**Is it safe?**
Full's skills never install anything without your yes, and they stop before steps that can't be undone. Every pull request is reviewed for unsafe scripts and instructions; see [SECURITY.md](SECURITY.md).

## Contributing

Each skill is one folder, one Skill Card and two test cases, which makes Full easy to contribute to. [CONTRIBUTING.md](CONTRIBUTING.md) walks you through it in 8 steps, and lists the skills we want next. Pick an issue labeled `good first issue`, or propose a skill with the Skill proposal form.

<a href="https://github.com/Alex-ship-cpu/full-skills/graphs/contributors"><img alt="Contributors" src="https://contrib.rocks/image?repo=Alex-ship-cpu/full-skills"></a>

If Full saves you time, a star helps other people find it.

## License

MIT, see [LICENSE](LICENSE). External skills belong to their authors and keep their own licenses.
