# Contributing to Full

Thanks for helping. Full is a pack of skills, the commands that run them in order, and a router that decides which skill runs each step. Most contributions are one of four things:

1. **A routing rule:** a signal for a stack the router doesn't know, or task words it misses. One edit to `routing.json` and one test. The best first contribution.
2. **A new skill:** one folder in `skills/`, one Skill Card, two test cases.
3. **A better skill:** sharper steps, a missing check, a trigger that fires at the right time.
4. **A registry entry** for an excellent external skill.

Everything here runs on Node.js 18 or newer, with nothing to install.

## Add a routing rule

1. Find what's missing. Run the router on a real project and a task in your own words:

   ```
   node scripts/route.mjs --format text --project ../your-app --task 'add a settings screen'
   ```

2. Edit `routing.json`. A stack is a few files that give it away, such as `{ "id": "astro", "label": "Astro", "files": ["astro.config.mjs"] }`. Task words go in the signal they belong to; end a word with `*` to match any ending.
3. Add a case for it in `test/route.test.mjs`, next to the similar ones.
4. Run `npm test` and `node scripts/catalog.mjs`, which checks the rules and regenerates `routing.md`.
5. Add a line under "Unreleased" in `CHANGELOG.md` and open a pull request.

## Add a skill in 8 steps

1. Fork the repo and create a branch: `git checkout -b skill/<name>`.
2. Create `skills/<name>/SKILL.md`. The fastest way is `/full-creator` in Claude Code, choosing "Contribute to Full". Or copy the template in `skills/full-creator/template.md`.
3. Fill in the whole [Skill Card](docs/skill-spec.md). Two fields decide whether the router ever picks your skill: `applies-to` (the stacks it's for) and `tags` (the kinds of task it serves), both using names from [routing.md](routing.md).
4. Add two test cases in `evals/<name>/`. Copy any case folder there and change the prompt and the graders.
5. Run `node scripts/catalog.mjs`. It checks your card and your test cases the way `claude plugin eval` loads them, and regenerates the README table, `registry.md`, `routing.md` and `docs/catalog.json`.
6. Run `npm test` and `claude plugin validate .`
7. Optional: run your test cases with `claude plugin eval . --case '<your-case>' --scaffold --allow-tools Bash,Write,Edit --runs 1`. These are real model runs on your own account.
8. Add a line under "Unreleased" in `CHANGELOG.md`, then open a pull request with the template.

For every pull request, CI runs the checker and the tests on Linux, Windows and macOS and validates the plugin, so you'll see right away if something is missing.

## What gets merged

- The Skill Card is complete, and the skill meets the Full bar at the bottom of the template.
- It fills a real gap. Check the catalog and the open issues first, so two people don't build the same skill.
- It's original work, or its license is respected and its author credited.
- Nothing is faked. A skill that tells Claude to simulate results, invent data or skip verification won't be merged, however good the rest is.

## External skills

To add one to `routing.json`, and so to `registry.md`, the skill needs a permissive license and recent maintenance, and you must have read its SKILL.md and every bundled script. Give its install command, its phase, its tags and its risk, and add its source with a link and the license.

## Versioning

Each skill has its own version in its Skill Card, and the plugin has one in `.claude-plugin/plugin.json`. MAJOR when triggers or behavior change in a way users must adapt to, MINOR for a new capability, PATCH for fixes and clearer wording. Details are in the [Skill Card spec](docs/skill-spec.md#versioning).

## Skills we want

Each of these is open for anyone to build. Comment on its issue before you start.

Full doesn't rebuild what already exists: reviews, debugging and verification come from Claude Code's built-in skills, planning and test-driven development from [superpowers](https://github.com/obra/superpowers), and design from [impeccable](https://github.com/pbakaus/impeccable) and Anthropic's frontend-design. These are the gaps:

- **full-onboard**: map an unfamiliar codebase for a newcomer
- **full-docs**: a README and docs that match the code, with every command run
- **full-ci**: a CI pipeline that runs green on the first push
- **full-release**: versions, changelog and release notes
- **full-deps**: dependency upgrades without surprises
- **full-api**: API design and contract checks
- **full-db**: schemas, migrations and indexes
- **full-perf**: measure first, then optimize
- **full-i18n**: translations and right-to-left layouts
- **full-fivem**: FiveM resource development (fxmanifest, client and server split, natives)
- **full-blender**: Blender to game-asset pipeline

## Reviews

Maintainers aim to review every pull request within 48 hours. Small, focused pull requests get merged fastest.

## Conduct

Everyone follows the [code of conduct](CODE_OF_CONDUCT.md). Report security problems privately, as [SECURITY.md](SECURITY.md) explains.

## License

By contributing, you agree that your contribution is licensed under the MIT License.
