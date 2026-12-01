---
name: full-creator
description: Adds the user's own skill to their Full setup. Drafts a new SKILL.md with a complete Skill Card, saves it where they choose, registers it so /full-auto can use it, and can prepare it as a pull request to the Full repo. Also sets which skills Full uses in a project. Use when the user types /full-creator or asks to add, create or contribute a skill for Full.
license: MIT
compatibility: Claude Code, installed as the Full plugin
metadata:
  version: "0.2.0"
  phase: setup
  priority: recommended
  status: beta
  depends-on: full-skill-names
  applies-to: any
  tags: none
  risk: medium
  conflicts-with: none
  author: Alex-ship-cpu
---

# /full-creator

Two jobs. Tell from the user's message which one they want, and ask only if it's genuinely unclear.

## Capabilities

- Drafts a new skill from a short interview, or from what the user already said
- Fills in the complete Skill Card and checks it against the Full bar
- Saves the skill for all projects, one project, or as a contribution to the Full repo
- Registers the skill so /full-auto and /full-skills can use it
- Sets the project's active skills

## A. Add a skill

1. **Get the idea.** What should the skill make Claude do, when should it trigger, and what does a great result look like? If the user already explained it earlier in the conversation, take it from there instead of asking again.
2. **Draft it** from `${CLAUDE_SKILL_DIR}/template.md`. If a skill-creator skill is installed, use it as well to test the draft.
3. **Fill the Skill Card completely**: name, description with a "Use when" clause, capabilities, "Done when", dependencies, priority, phase, status, version, applies-to, tags, risk and conflicts-with. The ones that matter most are the trigger clause and "Done when". A skill without a clear trigger never gets used, and one without a check for "done" produces work nobody can trust. Tags and applies-to must use the names in `${CLAUDE_PLUGIN_ROOT}/routing.md`, or the router never picks the skill.
4. **Save it where the user wants.** Ask once, unless they already said:
   - All projects: `~/.claude/skills/<name>/SKILL.md`
   - This project only: `.claude/skills/<name>/SKILL.md`
   - Contribute to Full, inside a clone of the Full repo: `skills/<name>/SKILL.md` and two test cases in `evals/<name>/`. Then run `node scripts/catalog.mjs`, which checks the card and the test cases and regenerates the catalog, `npm test` and `claude plugin validate .`, fix whatever they report, and offer to open the pull request.
5. **Register it.** For personal and project skills, add one row to `${CLAUDE_PLUGIN_DATA}/my-skills.md` so the other Full commands see it. If the file doesn't exist, create it with this header:

   ```
   | Skill | Phase | Use when | Saved in |
   |---|---|---|---|
   ```

6. **Hand it over.** Tell the user the command (`/<name>`). Claude Code picks up new skills in `~/.claude/skills` and `.claude/skills` without a restart; if that folder didn't exist when the session started, they run `/reload-skills` once.

## B. Choose the active skills

Run the listing and selection from /full-skill-names and save the choice to `${CLAUDE_PROJECT_DIR}/.claude/full.json`.

## Done when

- The new SKILL.md has a complete Skill Card and meets the Full bar in the template
- It's registered in my-skills.md, or, for a contribution, `node scripts/catalog.mjs` and `npm test` pass
- The user knows the command that runs it
