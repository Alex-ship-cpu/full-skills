# Full skill template

Copy the block below into `skills/<name>/SKILL.md` (or `~/.claude/skills/<name>/SKILL.md`) and replace every `<...>`. The fields form the Skill Card; `docs/skill-spec.md` in the Full repo explains each one.

```markdown
---
name: <kebab-case-name>
description: <What it does, in one or two sentences>. Use when <the situations and the exact phrases that should trigger it>.
license: MIT
metadata:
  version: "0.1.0"
  phase: <understand | plan | build | design | verify | ship | setup | all>
  priority: <core | recommended | optional>
  status: <stable | beta | experimental>
  depends-on: <skill names, comma-separated, or none>
  applies-to: <any, or stacks from routing.md, such as fivem or react>
  tags: <task tags from routing.md, such as docs or security, or none to run on every step of its phase>
  risk: <low | medium | high>
  conflicts-with: <skill names, comma-separated, or none>
  author: <your GitHub username>
---

# <Title>

<One short paragraph: the job, and what a great result looks like.>

## Capabilities

- <what it can do>
- <what it can do>
- <what it can do>

## Steps

1. <imperative step>
2. <imperative step>

## Quality bar

- <what separates expert work from average work in this domain>
- <the detail beginners miss>

## Avoid

- <a common failure> because <why it hurts>

## Done when

- <a check that proves the job is done: a command that passes, a file that opens, numbers that match>
- <another one>
```

Risk is `low` for a skill that only reads and advises, `medium` for one that changes files in the project, and `high` for one that acts outside the project or can't be undone: deploying, publishing, sending, deleting, paying. Full waits for the user's yes before every high-risk step.

For a contribution to the Full repo, also add two test cases in `evals/<name>/` (copy any case folder there as a starting point), then run `node scripts/catalog.mjs` and `npm test`.

## The Full bar

Reviewers check every new skill against this list. Each item is there for a reason.

- [ ] **Name** is kebab-case, at most 64 characters, matches its folder, and doesn't contain "claude" or "anthropic". Those words are reserved, and uploads that use them get rejected.
- [ ] **Description** says what the skill does, then "Use when" with real trigger phrases, in under 1,024 characters. It's the only part Claude sees before deciding to load the skill.
- [ ] **Skill Card is complete**: version, phase, priority, status, depends-on, applies-to, tags, risk, conflicts-with and author in `metadata`, and Capabilities and Done when lists in the body.
- [ ] **Routable**: its tags and applies-to use names from `routing.md`, so the router can pick it. A skill nothing routes to only runs when someone types its command.
- [ ] **Frontmatter** uses only `name`, `description`, `license`, `compatibility`, `metadata` and `allowed-tools`, with plain text values, so the skill also uploads to claude.ai.
- [ ] **Steps** are imperative, and anything non-obvious says why. Claude follows reasons better than bare rules.
- [ ] **Done when** lists real checks. Strict mode uses them as the phase's gate, and work nobody checked can't be trusted.
- [ ] **Nothing faked**: no "simulate the result", no placeholder output presented as real.
- [ ] **Short**: the body stays under about 300 lines, with long reference material in separate files linked from SKILL.md. A loaded skill is paid for on every later turn.
- [ ] **Original**, or the upstream license is respected and the author credited.
- [ ] **Validated**: at least two test cases in `evals/<name>/`.
