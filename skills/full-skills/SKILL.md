---
name: full-skills
description: Runs a task phase by phase, with the right skill at each step. The phases are understand, plan, build, design, verify and ship, and each skill loads only when its phase starts. Use when the user types /full-skills, or asks to use full skills, use all the skills, or work at full or pro level on a task.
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

# /full-skills

Work the user's task through the Full pack, one phase at a time, at a professional level.

## Capabilities

- Runs any task through six phases, always in the same order
- Picks the most specific skill for each phase from the registry and everything installed
- Loads each skill only when its phase starts, which keeps context and quota low
- Follows the project's chosen skills in `.claude/full.json`
- Falls back to the best installed skill when a recommended one is missing

Task: $ARGUMENTS
If that is empty, use the user's latest request. If there is no request at all, ask for it in one question.

## 1. Load the map, not everything

Read `${CLAUDE_PLUGIN_ROOT}/registry.md`, the catalog of skills and phases. Also read these if they exist:

- `${CLAUDE_PROJECT_DIR}/.claude/full.json`: the skills the user chose for this project. `"mode": "selected"` means use only the listed skills; `"mode": "full"` or no file means every skill is available.
- `${CLAUDE_PLUGIN_DATA}/my-skills.md`: skills the user added with /full-creator.

Don't load every skill body up front. A skill stays in context for the rest of the session once it loads, so each one you load "just in case" is a cost paid on every later turn. Load a skill when its phase arrives.

## 2. Run the phases in order

1. **Understand.** Restate the goal in one or two sentences and read the files that matter. List what's unknown. Ask only when a wrong guess would be expensive to undo.
2. **Plan.** For each remaining phase, pick the most specific skill that fits. Show it as a short list: phase, skill, why (one line each). Skip phases that don't apply: a backend script has no design phase.
3. **Build.** Do the work, invoking the chosen skill with the Skill tool.
4. **Design.** Anything with a UI or user-facing text gets a design or polish pass with the design skill.
5. **Verify.** Always. Use full-verify; nothing is called done before it passes.
6. **Ship.** Summarize what changed, how it was verified and what's left. Use launch or marketing skills only when the task is about releasing or selling something.

Tell the user in one line when you move to a new phase. No running commentary inside a phase.

## 3. When the best skill isn't installed

If the registry recommends an external skill that isn't in your skill listing, name it and give its install command from the registry, then continue with the best installed alternative. Don't install anything without the user's yes.
