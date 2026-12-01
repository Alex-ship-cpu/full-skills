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

"Done" means verified in this session. This skill is how.

## Capabilities

- Picks the strongest check available: run, test, build, open, read
- Reports what was verified, what wasn't, and how the user can check
- Fixes and re-runs on failure instead of reporting success
- Gives commands for the user's OS when a check can only run on their side

## Use the strongest check that applies

From strongest to weakest. Use the strongest one you can, and add a second when it's cheap.

1. **Run it.** Execute what the user will run, with realistic input, and check the output itself, not only the exit code. For a change to an app, Claude Code's built-in /verify builds and runs it for you; use it here when it's in your skill list.
2. **Tests.** Run the existing suite. If the change has no test, add a focused one.
3. **Build, typecheck, lint.** These catch a class of errors but say nothing about behavior, so they are never the only check for a behavior change.
4. **Open the result.** Render the page (screenshot it if you have a browser tool), open the generated file and read it back, recompute the key numbers a second way.
5. **Read-through.** Only when nothing above is possible, and then say that a read-through is all it was.

## Report honestly

End with this block:

**Verified:** what you ran or opened, and the result
**Not verified:** what you couldn't check, and why (needs the user's device, credentials, production data...)
**How to check it yourself:** one command or step, whenever something is unverified

Never write "should work", "works now" or "fixed" about anything in the Not verified line. When a check fails, fix it and run the check again. Report a failure you couldn't fix as a failure.

If the project has a task manifest at `${CLAUDE_PROJECT_DIR}/.claude/full-task.md`, add each check that ran under its Evidence heading, with the real result. Only checks from this session go there.

## When it can't run here

Some things only run on the user's side: their game server, phone, hardware or accounts. Say so plainly and give exact steps to verify there, with commands for the user's OS (PowerShell on Windows).

## Done when

- The report has the Verified and Not verified lines, plus How to check it yourself whenever something is unverified
- Every claim under Verified comes from a check that ran in this session
- Every failed check was fixed and run again, or is reported as a failure
