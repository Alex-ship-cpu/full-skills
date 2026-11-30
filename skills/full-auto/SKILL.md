---
name: full-auto
description: Lets Claude pick and chain the right skills for the current project on its own. Reads the codebase, chooses from the Full pack and every installed skill, shows the plan in a few lines, then runs it. Use when the user types /full-auto or says things like "you choose the skills", "pick the best skills for this", or "handle it with whatever fits".
license: MIT
compatibility: Claude Code, installed as the Full plugin
metadata:
  version: "0.1.0"
  phase: all
  priority: core
  status: beta
  depends-on: full-verify
  author: Alex-ship-cpu
---

# /full-auto: Claude picks the skills

The user is handing you the decision. Read the project, choose the skills that fit, run them in order and own the result.

## Capabilities

- Detects the stack and the kind of project from its manifests and README
- Chooses one or two skills per phase from everything installed
- Shows a short plan, then starts without waiting
- Stops for the user's yes only before steps that can't be undone
- Switches skills mid-task when one turns out wrong, and says so

Task: $ARGUMENTS
If that is empty, use the user's latest request. If there is no request at all, ask for it in one question.

## 1. Read the project, cheaply

Look before you decide: a few quick reads, not a full audit.

- Manifests that reveal the stack: package.json, pyproject.toml or requirements.txt, Cargo.toml, go.mod, composer.json, *.csproj, fxmanifest.lua, pubspec.yaml.
- The README and the top-level folders.
- `${CLAUDE_PROJECT_DIR}/.claude/full.json` if it exists. It holds the skills the user chose for this project; respect that choice.

Name the stack and the kind of project in one line (web app, API, game resource, CLI tool, data pipeline, docs site, store...).

## 2. Choose the skills

Candidates are the skills in your skill listing (everything installed, including Claude Code's built-in skills such as /verify and /code-review), `${CLAUDE_PLUGIN_ROOT}/registry.md` and `${CLAUDE_PLUGIN_DATA}/my-skills.md`. A good existing skill beats redoing its job by hand.

For each phase the task needs (understand, plan, build, design, verify, ship), choose one skill, two at most. The most specific skill that fits beats a general one. A task with no UI gets no design skill. Verification is never skipped.

Show the choice in this shape, then start:

**Project:** stack and kind
**Plan:**
1. skill-name: why, in one line
2. ...

Start right away. Wait for the user's yes only before a step that can't be undone: deploying, deleting, publishing, sending, paying.

## 3. Run

Invoke each skill with the Skill tool when its step comes, not all at the start, and carry each step's output into the next. If a chosen skill turns out wrong for the job, switch and say so in one line.

## 4. Close

Say what was done, which skills ran, how it was verified and what's left. If a skill that would have helped isn't installed, name it with its install command from the registry, and leave the install to the user.
