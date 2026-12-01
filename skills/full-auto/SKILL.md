---
name: full-auto
description: Lets Claude pick and chain the right skills for the current project on its own. Routes the task with Full's router, runs only the phases it needs, and shows the plan with a reason and a confidence for each step before running it. Use when the user types /full-auto or says things like "you choose the skills", "pick the best skills for this", or "handle it with whatever fits".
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
  conflicts-with: full-skills
  author: Alex-ship-cpu
---

# /full-auto: adaptive mode

The user is handing you the decision. Route the task, run only the phases it needs, and own the result. When the user wants every phase in a fixed order with a gate at each, that's /full-skills; don't run both on one task.

## Capabilities

- Routes the task with Full's router: the same task in the same project gets the same plan
- Detects the stack from the project's files
- Runs only the phases the task needs, each with a reason, a confidence and a risk level
- Keeps a task manifest, so the work can resume in a new session
- Stops for the user's yes only before high-risk steps

Task: $ARGUMENTS
If that is empty and `${CLAUDE_PROJECT_DIR}/.claude/full-task.md` has unfinished steps, resume it (section 5). If there is no task at all, ask for it in one question.

## 1. Route

Run the router. Pass the task in English, translated if the user wrote in another language, inside single quotes:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/route.mjs" --format text --task '<task in English>' --project "${CLAUDE_PROJECT_DIR}" --data "${CLAUDE_PLUGIN_DATA}"
```

It reads the project's files and `.claude/full.json`, and prints the stack, the confidence and the steps. Each step lists the skills to **use**, the ones to **pick** from (best first), why, and its risk. Install commands for the picks come last.

If Node.js isn't available or the router fails, say so in one line and apply the same rules yourself from `${CLAUDE_PLUGIN_ROOT}/routing.md`.

## 2. Choose

For each step, run everything under **use**, then the first skill under **pick** that's in your skill listing. If none is installed, do the step directly. The router only reads words and files, so you judge the fit: pass over a pick that doesn't suit the step, and when your listing has a skill that clearly fits better, such as one under **yours**, use it. Say why either way.

Add or drop a step when the project shows the router missed something, for example a UI change the task's words didn't reveal, and write the reason. Never drop verify from a plan that builds anything.

## 3. Show the plan, then start

**Project:** stack and kind of project, in one line
**Plan** (confidence: high, medium or low):
1. phase: skill, or "directly". Why, in one line.
2. ...

Low confidence means the task's words gave the router little to go on: say what you assumed. If a wrong guess would be expensive to undo, ask one question first; otherwise start right away.

Wait for the user's yes only before a high-risk step (the router marks it) or anything that can't be undone: deploying, deleting, publishing, sending, paying.

## 4. Run

Invoke each skill with the Skill tool when its step comes, not all at the start, and carry each step's output into the next. If a skill turns out wrong for the job, switch and say so in one line.

Keep the task manifest at `${CLAUDE_PROJECT_DIR}/.claude/full-task.md`, from the template in `${CLAUDE_PLUGIN_ROOT}/templates/full-task.md`, when the plan has a plan, design or ship step, or the work may not finish in this session. Update it when a step finishes, not after every action. The first time you create it, tell the user in one line, and that they can add it to `.gitignore`.

## 5. Resume

When the manifest has unfinished steps and the user gave no new task, continue from the first unfinished step. Before you rely on a line under Evidence, re-run that check if its files changed since. When the user gives a new task instead, say in one line what the old one had left, then replace the manifest.

## 6. Close

Say what was done, which skills ran, how it was verified and what's left. If a skill that would have helped isn't installed, give its install command from the router's output, and leave the install to the user.

## Done when

- Every step in the plan ran, or was dropped with the reason given
- The final message carries full-verify's report of what was and wasn't verified
- The task manifest, when the plan has one, matches what actually happened
