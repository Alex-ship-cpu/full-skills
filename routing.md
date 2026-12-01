# Full routing rules

How /full-auto and /full-skills turn a task into a plan. The router, `scripts/route.mjs`, applies these rules; read them yourself only when it can't run.

Generated from `routing.json` by `node scripts/catalog.mjs`. Edit that file, not this one.

## 1. Find the stack

Look for these signals in the project folder. Every match is part of the stack.

| Stack | Signals |
|---|---|
| Node.js | package.json |
| TypeScript | tsconfig.json |
| React | package.json mentions "react" |
| Next.js | next.config.js, or next.config.mjs, or next.config.ts, or package.json mentions "next" |
| Vite | vite.config.js, or vite.config.mjs, or vite.config.ts, or package.json mentions "vite" |
| Vue | package.json mentions "vue" |
| Svelte | package.json mentions "svelte" |
| Static HTML site | index.html; not when Node.js is found |
| Python | pyproject.toml, or requirements.txt, or setup.py, or Pipfile |
| Django | manage.py |
| FastAPI | requirements.txt mentions fastapi, or pyproject.toml mentions fastapi |
| Rust | Cargo.toml |
| Go | go.mod |
| PHP | composer.json |
| Laravel | artisan |
| Ruby | Gemfile |
| Java or Kotlin | pom.xml, or build.gradle, or build.gradle.kts |
| .NET | any .csproj file, or any .fsproj file, or any .sln file |
| Flutter or Dart | pubspec.yaml |
| Unity | ProjectSettings/ProjectVersion.txt |
| Godot | project.godot |
| FiveM resource | fxmanifest.lua, or __resource.lua, up to 3 folders deep |
| Blender | any .blend file, up to 2 folders deep, or __init__.py mentions bl_info |
| Docker | Dockerfile, or docker-compose.yml, or docker-compose.yaml, or compose.yaml, or compose.yml |

## 2. Read the task

Match the task's words, in English: whole words only, and a * matches any ending. Each signal adds its phases and tags.

| Signal | Words | Adds | Tags |
|---|---|---|---|
| question | `explain`, `how does`, `how do`, `what does`, `what is`, `why does`, `why is`, `where is`, `where does`, `tell me about` | understand | none |
| onboard | `onboard*`, `walk me through`, `new to this`, `codebase overview`, `map the codebase`, `project structure`, `where do i start` | understand | onboard |
| fix | `fix*`, `bug*`, `broken`, `error*`, `crash*`, `fail*`, `doesn't work`, `does not work`, `not working`, `isn't working`, `regression`, `exception`, `wrong` | understand, build, verify | debug |
| feature | `add`, `adds`, `adding`, `build`, `create`, `implement*`, `make`, `support`, `integrate`, `write`, `change`, `update`, `improve*`, `clean up`, `cleanup` | understand, build, verify | code |
| large | `refactor*`, `migrat*`, `rewrite`, `redesign`, `architect*`, `overhaul`, `from scratch`, `system`, `end-to-end`, `whole app` | understand, plan, build, verify | code |
| ui | `ui`, `ux`, `page`, `pages`, `homepage`, `landing`, `form`, `forms`, `button*`, `layout`, `style*`, `css`, `screen*`, `component*`, `responsive`, `theme`, `dark mode`, `animation*`, `modal`, `navbar`, `menu`, `toggle`, `dashboard`, `look`, `looks`, `visual*`, `ugly` | design, when the task builds something | design |
| test | `test`, `tests`, `testing`, `coverage`, `unit test*`, `e2e`, `tdd` | understand, build, verify | tdd |
| review | `review`, `audit`, `code quality`, `check my code`, `look over` | understand, verify | review |
| security | `security`, `secure`, `vulnerab*`, `xss`, `csrf`, `injection`, `secret*`, `password*`, `auth`, `authentication`, `login`, `jwt`, `permission*` | only its tags | security |
| performance | `slow`, `slower`, `performance`, `perf`, `optimi*`, `speed`, `faster`, `memory`, `latency`, `lag*`, `fps` | understand, build, verify | performance |
| docs | `readme`, `docs`, `documentation`, `document`, `guide`, `changelog`, `tutorial` | understand, build, verify; drops the code tag | docs |
| ci | `ci`, `github actions`, `pipeline`, `continuous integration` | understand, build, verify | ci |
| deps | `dependency`, `dependencies`, `upgrade*`, `outdated`, `npm audit`, `bump` | understand, build, verify | deps |
| api | `api`, `apis`, `endpoint*`, `rest`, `graphql`, `webhook*` | understand, build, verify | api |
| db | `database`, `databases`, `db`, `schema`, `migration*`, `sql`, `indexes`, `postgres*`, `mysql`, `sqlite`, `mongo*` | understand, build, verify | db |
| i18n | `i18n`, `translat*`, `locali*`, `rtl`, `right-to-left`, `languages`, `multilingual` | understand, build, verify | i18n |
| marketing | `marketing`, `seo`, `copywriting`, `marketing copy`, `landing page copy`, `conversion rate`, `ads` | understand, build, verify; drops the code tag | marketing |
| ship | `deploy*`, `release`, `publish*`, `ship`, `go live` | understand, verify, ship | release |
| destructive | `delete*`, `wipe`, `erase`, `purge`, `destroy`, `drop table`, `drop database`, `truncate`, `rm -rf`, `force push`, `force-push`, `reset --hard` | understand, build, verify; at least high risk | none |

- No signal adds a phase: understand, build and verify, with low or medium confidence.
- A plan that builds, designs or ships also gets verify. Understand always comes first.
- A signal with a risk raises the phases it adds, other than understand and verify, to at least that risk.
- A signal can drop a tag that another signal added: docs and marketing work isn't code, so they drop the code tag.
- Confidence: high with two or more matched words, medium with one, low with none.
- Strict mode (/full-skills) lists all six phases and marks the ones the task gives no sign of needing as skip, with the reason. It plans every task that builds something.

## 3. Phases

Always in this order. A step's gate must hold before the next step starts.

| Phase | Risk | Gate |
|---|---|---|
| understand | low | You can state the goal, the stack, the files involved and how the result will be checked. |
| plan | low | Every remaining step is written down with the skill that runs it and how it will be checked. |
| build | medium | The change is complete: no TODOs, stubs or placeholder code left in it. |
| design | medium | Every user-facing state is handled (empty, loading, error, success) and the wording is final. |
| verify | medium | A Verified / Not verified report, written from checks that ran in this session. |
| ship | high | The user said yes before anything left the machine, and the result was checked where it now lives. |

## 4. Choose the skills for each step

- **Use:** the always-on skills in their phase (`full-verify`), and every skill a chosen skill depends on.
- **Pick:** the step's candidates, best first. A skill made for the detected stack scores 4, each task tag it serves 2, a Full skill 1. When any candidate serves a task tag, or is made for the detected stack, the general ones drop out. Run the first one that's installed; with none installed, do the step directly.
- **Candidates:** the Full pack and the skills in registry.md for that phase, minus any that the project's `.claude/full.json` leaves out.
- **Selection:** always-on skills stay on whatever `.claude/full.json` says, and so do the skills a selected skill depends on.
- **Risk:** a step's risk is the highest of its phase and its skills. High means: wait for the user's yes before acting.
- **Conflicts:** two skills that conflict never run in the same task; the later pick gives way.
