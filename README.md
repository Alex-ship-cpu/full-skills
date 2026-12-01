<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
  <img alt="Full for Claude Code. Every task, through the right skills, in the right order: your task, understand, plan, build, design, verify, ship." src="docs/assets/banner-light.png" width="100%">
</picture>

<p>
  <a href="CHANGELOG.md"><img alt="Version 0.2.0" src="https://img.shields.io/badge/version-0.2.0-4A57E8"></a>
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
| Installed skills sit unused, or the wrong one runs | A router picks the skill for every step, and says why |
| Steps happen in whatever order comes up | Every task follows understand → plan → build → design → verify → ship, and skips only what it doesn't need |
| "Done" before anything ran | `full-verify` runs the work and says what was and wasn't checked |
| A new session forgets where the work stopped | A task manifest keeps the plan, the decisions and the evidence, so the next session picks up the work |
| You repeat "don't make it basic" every session | Five core principles load by themselves at the start of each session |

## Commands

| Command | What it does |
|---|---|
| `/full-auto [task]` | **Adaptive.** Routes the task, runs only the phases it needs, and shows the plan with a reason and a confidence for each step |
| `/full-skills [task]` | **Strict.** Every phase in a fixed order, each closed by a gate before the next one starts |
| `/full-skill-names` | Lists every skill you have, grouped by purpose, and lets you choose the active ones or keep "full" |
| `/full-creator` | Adds your own skill with a complete Skill Card, or sets the active skills |

`/full-auto` suits everyday work; use `/full-skills` when every phase should be checked. Run either one without a task to resume the last unfinished one. If another plugin uses the same name, use the long form, such as `/full:full-auto`.

## How it works

```mermaid
flowchart LR
  T["Your task"] --> R["Router"]
  F["Your project's files and .claude/full.json"] --> R
  R --> P["Plan: a skill, a reason and a risk for each step"]
  P --> S["Steps run in order, each skill loading when its step starts"]
  S --> V["full-verify checks the result"]
```

The router, [`scripts/route.mjs`](scripts/route.mjs), finds the stack from your project's files, reads the task's words and applies the rules in [`routing.json`](routing.json). This is its real output on a React app:

<!-- route-example:start -->
```
$ node scripts/route.mjs --format text --task 'add a contact form with email validation'
Full route: adaptive, confidence high
Task:    add a contact form with email validation
Stack:   Node.js (package.json), React (package.json mentions "react"), Vite (package.json mentions "vite")
Signals: feature (add); ui (form)
Skills:  every skill (no .claude/full.json)

 1. understand  no skill needed, do it directly
                why: always first: read before you change anything. Risk low.
 2. build       pick the first installed: superpowers:test-driven-development
                why: feature: "add". Risk medium.
 3. design      pick the first installed: impeccable, frontend-design
                why: ui: "form". Risk medium.
 4. verify      use full-verify (always on)
                why: always after building: done means verified. Risk medium.

Install commands, for picks that aren't installed (only with the user's yes):
  superpowers:test-driven-development: /plugin install superpowers@claude-plugins-official
  impeccable: npx skills add pbakaus/impeccable -g -a claude-code
  frontend-design: /plugin install frontend-design@claude-plugins-official
```
<!-- route-example:end -->

- **Same task, same plan.** Routing is plain rules, not a guess, so it has [its own tests](test/route.test.mjs). Claude runs the first installed skill on each step's list, can pass over one that doesn't fit and says why. Without Node.js, it follows the same rules from [routing.md](routing.md).
- **Each skill loads when its step starts,** not up front, so the context stays small.
- **Risky steps wait for you.** Deploying, publishing and deleting files stop for your yes.
- **Nothing is done until it's verified.** `full-verify` is always on, even when a project's selection leaves it out.
- **Work survives the session.** For longer tasks Full keeps `.claude/full-task.md`, with the goal, the plan, the decisions, the evidence and what's left.

A session-start hook adds Full's [core principles](hooks/core.md) to every session: never fake results, match the ask, true over pleasing, done means verified, best skill for the job.

## Skills

<!-- catalog:start -->
| Skill | What it does | Priority | Version |
|---|---|---|---|
| [`/full-auto`](skills/full-auto/SKILL.md) | Lets Claude pick and chain the right skills for the current project on its own. | core | 0.2.0 |
| [`/full-skills`](skills/full-skills/SKILL.md) | Runs a task through every phase in a fixed order and closes each phase with a gate before the next starts. | core | 0.2.0 |
| [`/full-verify`](skills/full-verify/SKILL.md) | Proves work actually functions before Claude calls it done. | core | 0.2.0 |
| [`/full-skill-names`](skills/full-skill-names/SKILL.md) | Lists every skill you have and lets you choose which ones Full uses. | core | 0.2.0 |
| [`/full-creator`](skills/full-creator/SKILL.md) | Adds the user's own skill to their Full setup. | recommended | 0.2.0 |
| [`/full-finder`](skills/full-finder/SKILL.md) | Finds, vets and installs a skill from skills.sh when nothing installed covers the task. | recommended | 0.2.0 |
<!-- catalog:end -->

Every skill carries a [Skill Card](docs/skill-spec.md): what it does, when it triggers, what it can do, when it's done, what it depends on and conflicts with, the stacks and kinds of task it serves, its risk, phase, priority, tests, version, status and author. The checker rejects an incomplete card or a test case that couldn't run, and this table is generated from the cards.

## Works with what you have

Full doesn't replace your skills. It conducts them.

| Source | Examples | Full uses them for |
|---|---|---|
| Built into Claude Code | `/verify`, `/run`, `/code-review`, `/security-review`, `/debug` | Verifying, reviewing and debugging |
| Anthropic's official plugins | [frontend-design](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design), [skill-creator](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator) | Design, and testing new skills |
| Community packs | [superpowers](https://github.com/obra/superpowers), [impeccable](https://github.com/pbakaus/impeccable), [marketingskills](https://github.com/coreyhaines31/marketingskills) | Planning, tests and debugging; design; marketing copy |
| Your own | Anything in `~/.claude/skills`, or new skills from `/full-creator` | Whatever you built them for |

[registry.md](registry.md) lists each one with its phase and install command.

## Choose skills per project

`/full-skill-names` saves your choice to `.claude/full.json` in the project. Commit it and your whole team works with the same skills.

```json
{ "mode": "selected", "skills": ["full-verify", "impeccable"] }
```

`{ "mode": "full" }`, or no file at all, means every skill is available. Whatever you choose, `full-verify` stays on, and so do the skills a chosen skill depends on.

## FAQ

**How is Full different from superpowers?**
superpowers is a development methodology with its own skills for planning, test-driven development and debugging. Full is a conductor: it sends each step of a task to the best skill you have, from any source, and holds every task to verification. superpowers is in Full's registry, so the router suggests its skills for the steps they fit, and Claude uses them when you have them installed.

**Does Full make Claude remember skills between sessions?**
No, and nothing can: every session starts fresh. Full keeps the cost low instead. At the start, Claude sees only the skill descriptions (about 700 tokens, measured with `claude plugin details`) plus the core principles (about 300). A skill's full instructions, about 750 to 1,400 tokens each, load only when its step arrives, and a routing plan adds about 200 to 500. What carries over between sessions is the work itself, in `.claude/full-task.md`.

**Does Full need Node.js?**
The router does: Node.js 18 or newer, which you already have if you installed Claude Code with npm. Without it, Claude applies the same rules from routing.md, so nothing breaks; it just reads one more page.

**Does it work on Windows and macOS?**
It's built to. The router and the checker are plain Node.js with no dependencies, and the session hook only reads a file with `cat`, which exists in Git Bash and as an alias in PowerShell. The tests are set up to run in CI on Linux, Windows and macOS, but installing and validating Full with Claude Code has only been tried on Linux so far. If anything breaks on your system, open a bug report.

**Can I use it on claude.ai?**
The commands need the Claude Code plugin. `full-verify` and `full-finder` are plain skills: install them with `npx skills add Alex-ship-cpu/full-skills --skill full-verify -a claude-code`, or upload them as skills on claude.ai.

**How do I add my own skill?**
Run `/full-creator`. It drafts the skill with a complete Skill Card and saves it for one project, for all projects, or as a pull request here.

**Is it safe?**
Full never installs anything without your yes, and every step the router marks high risk, such as deploying, publishing or deleting, waits for you. The router only reads your project's files: it changes nothing and makes no network calls. Every pull request is reviewed for unsafe scripts and instructions; see [SECURITY.md](SECURITY.md).

## Contributing

The smallest useful contribution is a line in [`routing.json`](routing.json): a signal for your stack, such as its config file, or task words the router misses, with a test. A new skill is one folder, one Skill Card and two test cases. [CONTRIBUTING.md](CONTRIBUTING.md) walks you through both and lists the skills we want next. Pick an issue labeled `good first issue`, or propose a skill with the Skill proposal form.

<a href="https://github.com/Alex-ship-cpu/full-skills/graphs/contributors"><img alt="Contributors" src="https://contrib.rocks/image?repo=Alex-ship-cpu/full-skills"></a>

If Full saves you time, a star helps other people find it.

## License

MIT, see [LICENSE](LICENSE). External skills belong to their authors and keep their own licenses.
