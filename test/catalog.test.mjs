import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, copyRepo, edit, write } from './helpers.mjs';

const CATALOG = join(ROOT, 'scripts', 'catalog.mjs');
const version = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version;

function check(dir) {
  const run = spawnSync(process.execPath, [CATALOG, '--check', '--root', dir], { encoding: 'utf8' });
  return { code: run.status, output: `${run.stdout}${run.stderr}` };
}

/** Breaks one thing in a fresh copy of the repo and expects the checker to name it. */
function rejects(name, breakIt, expected) {
  test(name, () => {
    const dir = copyRepo();
    breakIt(dir);
    const { code, output } = check(dir);
    assert.equal(code, 1, `the checker should fail, but printed:\n${output}`);
    assert.match(output, expected);
  });
}

const card = (skill) => `skills/${skill}/SKILL.md`;
const caseFile = (path) => `evals/full-verify/verify-catches-false-fix/${path}`;

test('the repo passes every check', () => {
  const { code, output } = check(ROOT);
  assert.equal(code, 0, output);
  assert.match(output, /catalog up to date/);
});

// Skill Cards
rejects('a dependency cycle', (dir) => edit(dir, card('full-verify'), (text) => text.replace('depends-on: none', 'depends-on: full-auto')),
  /dependency cycle: full-auto -> full-verify -> full-auto/);
rejects('a dependency that does not exist', (dir) => edit(dir, card('full-skill-names'), (text) => text.replace('depends-on: none', 'depends-on: full-nope')),
  /depends-on "full-nope" isn't a skill in this repo/);
rejects('a skill that depends on itself', (dir) => edit(dir, card('full-finder'), (text) => text.replace('depends-on: none', 'depends-on: full-finder')),
  /can't depend on itself/);
rejects('a conflict declared on one side only', (dir) => edit(dir, card('full-skills'), (text) => text.replace('conflicts-with: full-auto', 'conflicts-with: none')),
  /must list "full-auto" under conflicts-with too/);
rejects('a tag no task signal adds', (dir) => edit(dir, card('full-verify'), (text) => text.replace('tags: none', 'tags: nonsense')),
  /tag "nonsense" isn't added by any task signal/);
rejects('a stack the router does not know', (dir) => edit(dir, card('full-verify'), (text) => text.replace('applies-to: any', 'applies-to: cobol')),
  /applies-to names "cobol", which isn't a stack/);
rejects('a risk level that does not exist', (dir) => edit(dir, card('full-finder'), (text) => text.replace('risk: high', 'risk: extreme')),
  /metadata\.risk must be one of: low, medium, high/);
rejects('a missing card field', (dir) => edit(dir, card('full-creator'), (text) => text.replace('  conflicts-with: none\n', '')),
  /metadata\.conflicts-with is missing/);
rejects('a skill without "Done when"', (dir) => edit(dir, card('full-finder'), (text) => text.replace('## Done when', '## Finally')),
  /add a "## Done when" section/);
rejects('tags on a setup skill', (dir) => edit(dir, card('full-skill-names'), (text) => text.replace('tags: none', 'tags: docs')),
  /setup skills don't run as a step of a task/);

// Test cases
rejects('a schema_version without quotes', (dir) => edit(dir, caseFile('case.yaml'), (text) => text.replace('schema_version: "1.1"', 'schema_version: 1.1')),
  /schema_version must be "1\.1" in quotes/);
rejects('a case name that does not match its folder', (dir) => edit(dir, caseFile('case.yaml'), (text) => text.replace('name: verify-catches-false-fix', 'name: something-else')),
  /name must match the folder name "verify-catches-false-fix"/);
rejects('a grader without its settings block', (dir) => edit(dir, caseFile('graders/01-ran-the-code.md'), (text) => text.replace(/^---[\s\S]*?---\n/, '')),
  /without it the grader is silently ignored/);
rejects('a placeholder grader', (dir) => write(dir, caseFile('graders/04-expected-output.md'), '---\ntype: llm\nfocus: trace\nweight: 1\n---\n\nThe response completes the task the prompt asks for.\n'),
  /this is the placeholder grader/);
rejects('an unknown setting in prompt.md', (dir) => edit(dir, caseFile('prompt.md'), (text) => text.replace('max_turns:', 'model: opus\nmax_turns:')),
  /unknown setting "model" makes the case fail to load/);
rejects('prompt tags that leave out the skill', (dir) => edit(dir, caseFile('prompt.md'), (text) => text.replace('tags: [full-verify]', 'tags: [full-auto]')),
  /tags must be a list that includes the skill/);
rejects('an input file that is listed but missing', (dir) => edit(dir, caseFile('prompt.md'), (text) => text.replace('Input files: calc.py', 'Input files: calc.py, missing.txt')),
  /input file "missing\.txt" isn't in files\//);
rejects('input files without the script that places them', (dir) => edit(dir, caseFile('case.yaml'), (text) => text.replace(/context:\n {2}scaffold_script: place-files\.sh\n?/, '')),
  /set context\.scaffold_script/);
rejects('a test folder for a skill that does not exist', (dir) => mkdirSync(join(dir, 'evals', 'full-ghost', 'some-case'), { recursive: true }),
  /evals\/full-ghost: isn't the name of a skill/);
rejects('a skill with fewer than two valid test cases', (dir) => rmSync(join(dir, 'evals', 'full-finder', 'finder-prefers-installed'), { recursive: true }),
  /evals\/full-finder: needs at least 2 valid test cases \(found 1\)/);

// Routing rules
rejects('an always-on skill that does not exist', (dir) => edit(dir, 'routing.json', (text) => text.replace('"always-on": ["full-verify"]', '"always-on": ["full-ghost"]')),
  /always-on skill "full-ghost" isn't a skill in this repo/);
rejects('a task signal that adds an unknown phase', (dir) => edit(dir, 'routing.json', (text) => text.replace('"phases": ["understand", "verify", "ship"]', '"phases": ["understand", "verify", "launch"]')),
  /adds an unknown phase "launch"/);
rejects('a routed skill whose tag never matches', (dir) => edit(dir, 'routing.json', (text) => text.replace('"tags": ["debug"], "risk": "medium" }', '"tags": ["debugging"], "risk": "medium" }')),
  /tag "debugging" isn't added by any task signal, so it never matches/);
rejects('an external skill without an install command', (dir) => edit(dir, 'routing.json', (text) => text.replace(', "install": "npx skills add pbakaus/impeccable -g -a claude-code"', '')),
  /skill "impeccable" needs an install command/);
rejects('the same stack listed twice', (dir) => edit(dir, 'routing.json', (text) => text.replace('{ "id": "typescript"', '{ "id": "node"')),
  /stack "node" is listed twice/);

// Generated files and versions
rejects('a generated file edited by hand', (dir) => edit(dir, 'registry.md', (text) => `${text}\nhand edit\n`),
  /Out of date: registry\.md/);
rejects('a README router example that no longer matches the router', (dir) => edit(dir, 'README.md', (text) => text.replace('Full route: adaptive, confidence high', 'Full route: adaptive, confidence low')),
  /Out of date: README\.md/);
rejects('a plugin version without a changelog entry', (dir) => edit(dir, 'CHANGELOG.md', (text) => text.replace(`## [${version}]`, '## [9.9.9]')),
  new RegExp(`no "## \\[${version.replace(/\./g, '\\.')}\\]" entry`));
rejects('a README badge with an old version', (dir) => edit(dir, 'README.md', (text) => text.replace(`badge/version-${version}-`, 'badge/version-0.0.1-')),
  new RegExp(`the version badge doesn't say ${version.replace(/\./g, '\\.')}`));
