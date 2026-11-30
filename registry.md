# Full registry

The catalog that /full-skills, /full-auto and /full-skill-names read. Keep it short: it loads every time a Full command runs.

Phases, in order: understand → plan → build → design → verify → ship. Setup skills manage Full itself.

## Full pack

Generated from each skill's Skill Card by `node scripts/catalog.mjs`. Edit the SKILL.md files, not this table.

<!-- catalog:start -->
| Skill | Phase | Priority | Depends on | Use when |
|---|---|---|---|---|
| full-auto | all | core | full-verify | the user types /full-auto or says things like "you choose the skills", "pick the best skills for this", or "handle it with whatever fits" |
| full-skills | all | core | full-verify | the user types /full-skills, or asks to use full skills, use all the skills, or work at full or pro level on a task |
| full-verify | verify | core | none | any build, fix or file-generation task is about to be called done, and whenever the user asks "does it work", "test it" or "verify" |
| full-skill-names | setup | core | none | the user types /full-skill-names or asks what skills they have, to show their skills, or which skills Claude can use |
| full-finder | plan | recommended | none | the user asks "is there a skill for X", "find me a skill", or "what skill should I install", or when a task clearly needs expertise no installed skill covers |
| full-creator | setup | recommended | full-skill-names | the user types /full-creator or asks to add, create or contribute a skill for Full |
<!-- catalog:end -->

## Built into Claude Code

These come with Claude Code. Which ones you have depends on your version, so use one only when it appears in your skill list. Prefer them to rebuilding the same step by hand.

| Skill | Phase | Use when |
|---|---|---|
| /verify | verify | A code change to an app has to be built and run to prove it works |
| /run | verify | You want to launch the app and see a change working |
| /code-review | verify | A change needs a review before it's merged |
| /security-review | verify | Changes touch authentication, user input or secrets |
| /debug | build | Something is broken and the cause isn't clear |

## Recommended external skills (install separately)

| Skill | Phase | Use when | Install |
|---|---|---|---|
| superpowers | plan, build | Planning, test-driven development, systematic debugging | `/plugin install superpowers@claude-plugins-official` |
| impeccable | design | Any UI: shape, critique, audit, polish | `npx skills add pbakaus/impeccable -g -a claude-code` |
| marketingskills | ship | Copy, landing pages, SEO, launch, growth | `npx skills add coreyhaines31/marketingskills --skill copywriting --skill page-cro -g -a claude-code` (pick only the skills you need) |
| skill-creator | setup | Writing and testing new skills | `/plugin install skill-creator@claude-plugins-official` |

External skills belong to their authors and keep their own licenses: [superpowers](https://github.com/obra/superpowers) (MIT), [impeccable](https://github.com/pbakaus/impeccable) (Apache-2.0), [marketingskills](https://github.com/coreyhaines31/marketingskills) (MIT), [skill-creator](https://github.com/anthropics/claude-plugins-official).

## Adding a skill

See [CONTRIBUTING.md](CONTRIBUTING.md).
