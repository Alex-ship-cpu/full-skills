---
name: full-skills
description: Runs a task through every phase in a fixed order and closes each phase with a gate before the next starts. The phases are understand, plan, build, design, verify and ship, and none is skipped without a written reason. Use when the user types /full-skills, or asks to use full skills, use all the skills, or work at full or pro level on a task.
license: MIT
compatibility: Claude Code, installed as the Full plugin
metadata:
  version: "0.2.0"
  phase: all
  priority: core
  status: beta
  depends-on: full-verify
  applies-to: any
  tags: none
  risk: medium
  conflicts-with: full-auto
  author: Alex-ship-cpu
---

# /full-skills: strict mode

Every phase, in a fixed order, each closed by its gate. For a lighter run that does only the phases a task needs, the user runs /full-auto instead; don't run both on one task.

## Capabilities

- Runs every phase in a fixed order: understand, plan, build, design, verify, ship
- Closes each phase with a written gate before the next one starts
- Records every skipped phase with its reason, so none is dropped silently
- Picks each phase's skill with Full's router, following the project's selection in `.claude/full.json`
- Keeps a task manifest that a new session can resume

Task: $ARGUMENTS
If that is empty and `${CLAUDE_PROJECT_DIR}/.claude/full-task.md` holds an unfinished task, resume it at its first open phase. If there is no task at all, ask for it in one question.

## 1. Route

Pass the task in English, translated if needed, inside single quotes:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/route.mjs" --mode strict --format text --task '<task in English>' --project "${CLAUDE_PROJECT_DIR}" --data "${CLAUDE_PLUGIN_DATA}"
```

The output lists all six phases. Each has the skills to **use**, the ones to **pick** from (best first), a reason, a risk and a gate. Install commands for the picks come last. Phases the task gives no sign of needing, such as design with no UI or ship with no release, come back as skip, with the reason. If the router can't run, say so in one line and apply `${CLAUDE_PLUGIN_ROOT}/routing.md` yourself.

## 2. Write the manifest

Create `${CLAUDE_PROJECT_DIR}/.claude/full-task.md` from `${CLAUDE_PLUGIN_ROOT}/templates/full-task.md`, with all six phases in its plan table. Strict mode always keeps it. The first time, tell the user in one line, and that they can add it to `.gitignore`.

Show the plan in a few lines (phase, skill, why), then start.

## 3. Run each phase, then close its gate

For each phase, in order:

1. Load its skill with the Skill tool when the phase starts, not before: a loaded skill stays in context for the rest of the session. Use the first installed skill under pick that suits the phase; with none, do the phase directly. Say why when you pass over a pick.
2. Do the phase's work.
3. Check the gate: the router's gate for the phase, plus every line under "Done when" in the skill that ran, if it has that section. All of them must hold. If one doesn't, keep working on this phase.
4. Mark the phase done in the manifest, with one line of evidence, tell the user in one line, and move on.

A phase marked skip stays skipped only once understanding the project confirms the reason; otherwise run it. Write every skip and its reason in the manifest. Never skip verify when anything was built.

High-risk phases, ship and any step the router marks high, wait for the user's yes before acting.

## 4. Close

Say what was done, how it was verified, with full-verify's report, and what's left. If a recommended skill wasn't installed, give its install command, and leave the install to the user.

## Done when

- Every phase is marked done or skipped in the manifest, and every skip has its reason
- Each done phase met its gate, with a line of evidence
- The final message carries full-verify's report of what was and wasn't verified
