# Contributing to Full

Thanks for helping. Full is a pack of skills plus the commands that run them in order. Most contributions are one of three things:

1. **A new skill:** one folder in `skills/`, one Skill Card, two test cases.
2. **A better skill:** sharper steps, a missing check, a trigger that fires at the right time.
3. **A registry entry** for an excellent external skill.

## Add a skill in 8 steps

1. Fork the repo and create a branch: `git checkout -b skill/<name>`.
2. Create `skills/<name>/SKILL.md`. The fastest way is `/full-creator` in Claude Code, choosing "Contribute to Full". Or copy the template in `skills/full-creator/template.md`.
3. Fill in the whole [Skill Card](docs/skill-spec.md): name, description with a "Use when" clause, capabilities, dependencies, priority, phase, status, version and author.
4. Add two test cases in `evals/<name>/`. Copy any case folder there and change the prompt and the graders.
5. Regenerate the catalog: `node scripts/catalog.mjs`. It checks your card and updates the README, `registry.md` and `docs/catalog.json`.
6. Validate the plugin: `claude plugin validate .`
7. Optional: run your tests with `claude plugin eval . --case '<your-case>' --scaffold --allow-tools Bash,Write,Edit --runs 1`. These are real model runs on your own account.
8. Add a line under "Unreleased" in `CHANGELOG.md`, then open a pull request with the template.

CI runs steps 5 and 6 on every pull request, so you'll see right away if something is missing.

## What gets merged

- The Skill Card is complete, and the skill meets the Full bar at the bottom of the template.
- It fills a real gap. Check the catalog and the open issues first, so two people don't build the same skill.
- It's original work, or its license is respected and its author credited.
- Nothing is faked. A skill that tells Claude to simulate results, invent data or skip verification won't be merged, however good the rest is.

## External skills

To add one to the "Recommended external skills" table in `registry.md`, the skill needs a permissive license and recent maintenance, and you must have read its SKILL.md and every bundled script. Include the install command and link the license.

## Versioning

Each skill has its own version in its Skill Card, and the plugin has one in `.claude-plugin/plugin.json`. MAJOR when triggers or behavior change in a way users must adapt to, MINOR for a new capability, PATCH for fixes and clearer wording. Details are in the [Skill Card spec](docs/skill-spec.md#versioning).

## Skills we want

Each of these is open for anyone to build. Comment on its issue before you start.

Full doesn't rebuild what already exists: reviews, debugging and verification come from Claude Code's built-in skills, and planning and test-driven development from [superpowers](https://github.com/obra/superpowers). These are the gaps:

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
