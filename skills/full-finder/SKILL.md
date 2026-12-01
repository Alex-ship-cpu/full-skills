---
name: full-finder
description: Finds, vets and installs a skill from skills.sh when nothing installed covers the task. Reads the skill and its scripts, checks license and maintenance, recommends one, and installs only on the user's yes. Use when the user asks "is there a skill for X", "find me a skill", or "what skill should I install", or when a task clearly needs expertise no installed skill covers.
license: MIT
metadata:
  version: "0.2.0"
  phase: setup
  priority: recommended
  status: beta
  depends-on: none
  applies-to: any
  tags: none
  risk: high
  conflicts-with: none
  author: Alex-ship-cpu
---

# Full finder

## Capabilities

- Uses an installed skill first when one already fits
- Searches skills.sh with the open skills CLI
- Reads each candidate's SKILL.md and bundled scripts before recommending it
- Checks license, maintenance and safety
- Installs only after the user says yes

## 1. Check what's already here

Look at the skill listing in your context first, then the Full registry if the plugin is installed (`${CLAUDE_PLUGIN_ROOT}/registry.md`). If an installed skill fits, use it and stop here.

## 2. Search

Run `npx skills find <keywords>`, the open skills CLI, which searches skills.sh. Try two or three keyword variants. If npx isn't available, search the web for "<topic> agent skill SKILL.md".

## 3. Vet before you recommend

For the top two or three candidates, open the repository and read the SKILL.md itself, not just its listing:

- **Real expertise.** Specific steps, domain knowledge and checks, not a thin "you are an expert in X" prompt.
- **License.** Present and permissive (MIT, Apache-2.0, BSD). No license means no right to use it.
- **Alive.** Recent commits and real usage (stars, installs, open issues being answered).
- **Safe.** Read every bundled script before you recommend it. Reject anything that downloads and runs remote code, sends data somewhere unexpected, or asks for credentials. A skill runs with the user's permissions.

Recommend one, with a line on why and its exact install command:

- `npx skills add <owner/repo> --skill <name> -a claude-code` (add `-g` to install for all projects), or
- `/plugin marketplace add <owner/repo>` when the repository ships as a Claude Code plugin.

## 4. Install only on a yes

Installing runs code from the internet with the user's permissions, which is why it waits for their yes. After installing, add one row to `${CLAUDE_PLUGIN_DATA}/my-skills.md` (Full plugin installs only), with the phase it serves, so /full-auto can pick it.

## Done when

- The user got one recommendation, with why, its license and its exact install command
- Every bundled script of the recommended skill was read before recommending it
- Nothing was installed without the user's yes
