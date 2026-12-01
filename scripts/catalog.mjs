#!/usr/bin/env node
// Checks every Skill Card, test case and routing rule, then regenerates the catalog from them.
//
//   node scripts/catalog.mjs              check everything, then write the generated files
//   node scripts/catalog.mjs --check      check everything, and fail if a generated file is out of date (CI)
//   node scripts/catalog.mjs --root DIR   work on another copy of the repo (the tests use this)
//
// No dependencies: Node.js 18 or newer, on Windows, macOS and Linux.

import { writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASES, CARD_PHASES, PRIORITIES, STATUSES, RISKS, readText, isDir, isFile, parseFrontmatter,
  parseFlowList, parseCaseYaml, readCards, findCycle,
} from './lib/full.mjs';
import { route, renderText } from './route.mjs';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const rootIndex = args.indexOf('--root');
const ROOT = rootIndex === -1 ? join(dirname(fileURLToPath(import.meta.url)), '..') : resolve(args[rootIndex + 1] || '.');

const PORTABLE_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];
const REQUIRED_META = ['version', 'phase', 'priority', 'status', 'depends-on', 'applies-to', 'tags', 'risk', 'conflicts-with', 'author'];
const MIN_EVALS = 2;
const PROMPT_SETTINGS = ['tags', 'max_turns', 'timeout_seconds', 'allowed_tools'];
const GRADER_TYPES = ['llm', 'regex', 'file_exists', 'tool_used', 'tool_order', 'baseline'];
const RESERVED_CASE_NAMES = ['results', 'mocks', 'node_modules', 'files', 'true', 'false', 'null'];
const PLACEHOLDER_GRADERS = [/^The result matches this description:/i, /^The response completes the task the prompt asks for\.?$/i];
const MARKERS = { catalog: ['<!-- catalog:start -->', '<!-- catalog:end -->'], example: ['<!-- route-example:start -->', '<!-- route-example:end -->'] };
// The README shows the router's real output for this task and project, regenerated on every run.
const EXAMPLE = { task: 'add a contact form with email validation', project: 'evals/full-auto/auto-names-stack-and-plan/files' };
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const read = (path) => readText(join(ROOT, path));

// 1. Routing rules
let rules = { phases: [], stacks: [], intents: [], skills: [], 'always-on': [], sources: {} };
try {
  rules = { ...rules, ...JSON.parse(read('routing.json')) };
} catch (error) {
  fail('routing.json', `can't read it: ${error.message}`);
}
const stackIds = new Set();
const signalTags = new Set();
checkRouting();

function checkRouting() {
  const where = 'routing.json';
  if (rules.phases.map((phase) => phase.id).join() !== PHASES.join()) fail(where, `"phases" must list ${PHASES.join(', ')}, in that order`);
  for (const phase of rules.phases) {
    if (!RISKS.includes(phase.risk)) fail(where, `phase "${phase.id}" needs a risk: ${RISKS.join(', ')}`);
    if (typeof phase.gate !== 'string' || !phase.gate.trim()) fail(where, `phase "${phase.id}" needs a gate: the check that closes it`);
  }

  for (const stack of rules.stacks) {
    if (!KEBAB.test(stack.id || '')) fail(where, `stack id "${stack.id}" must be kebab-case`);
    if (stackIds.has(stack.id)) fail(where, `stack "${stack.id}" is listed twice`);
    stackIds.add(stack.id);
    if (!stack.label) fail(where, `stack "${stack.id}" needs a label`);
    if (!(stack.files || []).length && !(stack.extensions || []).length && !(stack.contains || []).length) {
      fail(where, `stack "${stack.id}" needs at least one signal: files, extensions or contains`);
    }
    for (const pair of stack.contains || []) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair.some((part) => typeof part !== 'string' || !part)) {
        fail(where, `stack "${stack.id}": each "contains" entry is ["file", "text it contains"]`);
      }
    }
    for (const extension of stack.extensions || []) if (!/^\.\w+$/.test(extension)) fail(where, `stack "${stack.id}": "${extension}" isn't an extension like ".csproj"`);
    if (stack.depth !== undefined && !(Number.isInteger(stack.depth) && stack.depth >= 0 && stack.depth <= 3)) {
      fail(where, `stack "${stack.id}": depth must be a whole number from 0 to 3`);
    }
  }
  for (const stack of rules.stacks) {
    for (const other of stack.unless || []) if (!stackIds.has(other)) fail(where, `stack "${stack.id}": "unless" names an unknown stack "${other}"`);
  }

  const signalIds = new Set();
  for (const intent of rules.intents) {
    const name = `signal "${intent.id}"`;
    if (!KEBAB.test(intent.id || '')) fail(where, `${name}: ids are kebab-case`);
    if (signalIds.has(intent.id)) fail(where, `${name} is listed twice`);
    signalIds.add(intent.id);
    if (!Array.isArray(intent.words) || !intent.words.length) fail(where, `${name} needs words`);
    const seen = new Set();
    for (const word of intent.words || []) {
      if (typeof word !== 'string' || !word || word !== word.trim().toLowerCase() || /\s{2}/.test(word)) {
        fail(where, `${name}: "${word}" must be lowercase, with single spaces and none around it`);
      }
      if (seen.has(word)) fail(where, `${name}: "${word}" is listed twice`);
      seen.add(word);
    }
    const phases = [...(intent.phases || []), ...(intent['with-build'] || [])];
    for (const phase of phases) if (!PHASES.includes(phase)) fail(where, `${name} adds an unknown phase "${phase}"`);
    for (const tag of intent.tags || []) {
      if (!KEBAB.test(tag)) fail(where, `${name}: tag "${tag}" must be kebab-case`);
      signalTags.add(tag);
    }
    if (!phases.length && !(intent.tags || []).length) fail(where, `${name} adds no phase and no tag, so it does nothing`);
    if (intent.risk !== undefined && !RISKS.includes(intent.risk)) fail(where, `${name}: risk must be one of ${RISKS.join(', ')}`);
  }
  for (const intent of rules.intents) {
    for (const tag of intent.drops || []) if (!signalTags.has(tag)) fail(where, `signal "${intent.id}" drops tag "${tag}", which no signal adds`);
  }

  if (!Array.isArray(rules['always-on'])) fail(where, '"always-on" must be a list of skill names');
  const sources = rules.sources || {};
  for (const [name, source] of Object.entries(sources)) {
    if (!source.builtin && (!source.url || !source.license)) fail(where, `source "${name}" needs a url and a license`);
  }
  const names = new Set();
  for (const skill of rules.skills) {
    const name = `skill "${skill.name}"`;
    if (!skill.name) {
      fail(where, 'every skill needs a name');
      continue;
    }
    if (names.has(skill.name)) fail(where, `${name} is listed twice`);
    names.add(skill.name);
    if (![...PHASES, 'setup'].includes(skill.phase)) fail(where, `${name}: phase must be one of ${[...PHASES, 'setup'].join(', ')}`);
    if (!RISKS.includes(skill.risk)) fail(where, `${name}: risk must be one of ${RISKS.join(', ')}`);
    for (const tag of skill.tags || []) if (!signalTags.has(tag)) fail(where, `${name}: tag "${tag}" isn't added by any task signal, so it never matches`);
    for (const id of skill['applies-to'] || []) if (id !== 'any' && !stackIds.has(id)) fail(where, `${name}: applies-to names an unknown stack "${id}"`);
    const source = sources[skill.from];
    if (!source) fail(where, `${name}: "from" must name an entry in "sources" (found "${skill.from}")`);
    else if (!source.builtin && !skill.install) fail(where, `${name} needs an install command`);
    if (skill.step === false && !skill.note) fail(where, `${name} isn't a step, so it needs a note saying what uses it`);
  }
}

// 2. Skill Cards
const { cards, problems } = readCards(ROOT);
for (const [where, message] of problems) fail(where, message);
if (!cards.length) fail('skills/', 'no skills found');
const cardByName = new Map(cards.map((card) => [card.name, card]));
const routedNames = new Set(rules.skills.map((skill) => skill.name));

for (const card of cards) {
  const { path: file, folder, data, meta, description } = card;
  for (const key of Object.keys(data)) {
    if (!PORTABLE_KEYS.includes(key)) fail(file, `"${key}" isn't a portable frontmatter field (allowed: ${PORTABLE_KEYS.join(', ')})`);
  }
  if (card.name !== folder) fail(file, `name "${card.name}" must match its folder "${folder}"`);
  if (!KEBAB.test(folder) || folder.length > 64) fail(file, 'name must be kebab-case, at most 64 characters');
  if (/claude|anthropic/.test(folder)) fail(file, 'name must not contain "claude" or "anthropic"');
  if (!description) fail(file, 'description is missing');
  if (description.length > 1024) fail(file, `description is ${description.length} characters; the limit is 1024`);
  if (/[<>]/.test(description)) fail(file, 'description must not contain < or >');
  if (!card.triggers) fail(file, 'description needs a "Use when ..." clause: it is how Claude knows when to load the skill');
  if (!card.license) fail(file, 'license is missing');

  for (const key of REQUIRED_META) if (!meta[key]) fail(file, `metadata.${key} is missing`);
  if (meta.version && !/^\d+\.\d+\.\d+$/.test(meta.version)) fail(file, `metadata.version "${meta.version}" isn't semantic versioning (x.y.z)`);
  if (meta.phase && !CARD_PHASES.includes(meta.phase)) fail(file, `metadata.phase must be one of: ${CARD_PHASES.join(', ')}`);
  if (meta.priority && !PRIORITIES.includes(meta.priority)) fail(file, `metadata.priority must be one of: ${PRIORITIES.join(', ')}`);
  if (meta.status && !STATUSES.includes(meta.status)) fail(file, `metadata.status must be one of: ${STATUSES.join(', ')}`);
  if (meta.risk && !RISKS.includes(meta.risk)) fail(file, `metadata.risk must be one of: ${RISKS.join(', ')}`);
  if (card.appliesTo.includes('any') && card.appliesTo.length > 1) fail(file, 'applies-to is either "any" or a list of stacks, not both');
  for (const id of card.appliesTo) {
    if (id !== 'any' && !stackIds.has(id)) fail(file, `applies-to names "${id}", which isn't a stack in routing.json`);
  }
  for (const tag of card.tags) {
    if (!signalTags.has(tag)) fail(file, `tag "${tag}" isn't added by any task signal in routing.json, so it never matches`);
  }
  if (['setup', 'all'].includes(card.phase) && card.tags.length) {
    fail(file, `${card.phase} skills don't run as a step of a task, so their tags must be none`);
  }

  if (card.capabilities.length < 2) fail(file, 'add a "## Capabilities" section with at least two bullets');
  if (card.doneWhen.length < 1) fail(file, 'add a "## Done when" section: the checks that say the skill finished its job');
  const lines = card.body.split('\n').length;
  if (lines > 300) fail(file, `body is ${lines} lines; keep it under 300 and move reference material to separate files`);
}

// 3. How skills relate: dependencies, conflicts, always-on
for (const card of cards) {
  for (const dependency of card.dependsOn) {
    if (dependency === card.name) fail(card.path, "a skill can't depend on itself");
    else if (!cardByName.has(dependency)) fail(card.path, `depends-on "${dependency}" isn't a skill in this repo`);
  }
  for (const other of card.conflictsWith) {
    if (other === card.name) fail(card.path, "a skill can't conflict with itself");
    else if (!cardByName.has(other) && !routedNames.has(other)) fail(card.path, `conflicts-with "${other}" isn't a skill in this repo or in routing.json`);
    else if (cardByName.has(other) && !cardByName.get(other).conflictsWith.includes(card.name)) {
      fail(card.path, `conflicts with "${other}", so ${cardByName.get(other).path} must list "${card.name}" under conflicts-with too`);
    }
    if (card.dependsOn.includes(other)) fail(card.path, `"${other}" is under both depends-on and conflicts-with`);
  }
}
const cycle = findCycle(new Map(cards.map((card) => [card.name, card.dependsOn])));
if (cycle) fail('skills/', `dependency cycle: ${cycle.join(' -> ')}. A skill can't need itself, even through others.`);
for (const name of rules['always-on'] || []) {
  if (!cardByName.has(name)) fail('routing.json', `always-on skill "${name}" isn't a skill in this repo`);
}
for (const skill of rules.skills) {
  for (const other of skill['conflicts-with'] || []) {
    if (!cardByName.has(other) && !routedNames.has(other)) fail('routing.json', `skill "${skill.name}": conflicts-with "${other}" isn't a known skill`);
  }
}

// 4. Test cases, checked the way `claude plugin eval` loads them
const evalsDir = join(ROOT, 'evals');
if (isDir(evalsDir)) {
  for (const folder of readdirSync(evalsDir).sort()) {
    if (folder === 'results' || !isDir(join(evalsDir, folder))) continue;
    if (!cardByName.has(folder)) fail(`evals/${folder}`, "isn't the name of a skill in skills/, so these tests have nothing to test");
  }
}
for (const card of cards) {
  const dir = join(evalsDir, card.name);
  let valid = 0;
  if (isDir(dir)) {
    for (const name of readdirSync(dir).sort()) if (isDir(join(dir, name)) && checkCase(card.name, name)) valid += 1;
  }
  card.tests = valid;
  if (valid < MIN_EVALS) fail(`evals/${card.name}`, `needs at least ${MIN_EVALS} valid test cases (found ${valid})`);
}

function checkCase(skill, name) {
  const base = `evals/${skill}/${name}`;
  const dir = join(ROOT, base);
  const before = errors.length;
  const bad = (file, message) => fail(file ? `${base}/${file}` : base, message);

  if (!/^[a-z][a-z0-9-]*$/.test(name) || RESERVED_CASE_NAMES.includes(name)) {
    bad('', `case folders use lowercase letters, digits and hyphens, start with a letter, and aren't named ${RESERVED_CASE_NAMES.join(', ')}`);
  }

  let prompt = '';
  if (!isFile(join(dir, 'prompt.md'))) {
    bad('prompt.md', 'missing');
  } else {
    const parsed = parseFrontmatter(read(`${base}/prompt.md`));
    if (!parsed.data) {
      bad('prompt.md', 'needs the settings block between --- lines on top (tags, max_turns, timeout_seconds, allowed_tools)');
    } else {
      for (const problem of parsed.problems) bad('prompt.md', problem);
      for (const key of Object.keys(parsed.data)) {
        if (!PROMPT_SETTINGS.includes(key)) bad('prompt.md', `unknown setting "${key}" makes the case fail to load (allowed: ${PROMPT_SETTINGS.join(', ')})`);
      }
      const tags = parseFlowList(parsed.data.tags);
      if (!tags || !tags.includes(skill)) bad('prompt.md', `tags must be a list that includes the skill, such as [${skill}]`);
      for (const key of ['max_turns', 'timeout_seconds']) {
        if (!/^[1-9]\d*$/.test(parsed.data[key] || '')) bad('prompt.md', `${key} must be a whole number above 0`);
      }
      const tools = parseFlowList(parsed.data.allowed_tools);
      if (!tools || !tools.length) bad('prompt.md', 'allowed_tools must be a list, such as [Read, Glob, Grep, Skill, Write, Edit, Bash]');
      prompt = parsed.body.trim();
      if (!prompt) bad('prompt.md', 'the prompt after the settings block is empty');
    }
  }

  let scaffold = null;
  if (!isFile(join(dir, 'case.yaml'))) {
    bad('case.yaml', 'missing');
  } else {
    const { data, raw, problems: yamlProblems } = parseCaseYaml(read(`${base}/case.yaml`));
    for (const problem of yamlProblems) bad('case.yaml', problem);
    if (!/^(["'])1\.1\1$/.test(raw.schema_version || '')) {
      bad('case.yaml', 'schema_version must be "1.1" in quotes; unquoted, it reads as a number and the case fails to load');
    }
    if (data.name !== name) bad('case.yaml', `name must match the folder name "${name}" (found "${data.name ?? ''}")`);
    if (typeof data.expected_outcome !== 'string' || !data.expected_outcome.trim()) bad('case.yaml', 'expected_outcome must say what success looks like');
    if (data.context !== undefined) {
      if (typeof data.context !== 'object') bad('case.yaml', 'context must be a map: "context:", then "  scaffold_script: place-files.sh" below it');
      else scaffold = data.context.scaffold_script || null;
    }
  }

  const filesDir = join(dir, 'files');
  const inputLine = prompt.split('\n').map((line) => line.trim()).find((line) => /^Input files:/i.test(line));
  if (isDir(filesDir)) {
    if (!scaffold) bad('case.yaml', 'the case has a files/ folder, so set context.scaffold_script, or the run starts without its files');
    if (!inputLine) bad('prompt.md', 'the case has a files/ folder, so end the prompt with a line "Input files: a, b"');
  }
  if (scaffold && !isFile(join(dir, scaffold))) bad('case.yaml', `scaffold_script "${scaffold}" doesn't exist in the case folder`);
  if (inputLine) {
    for (const file of inputLine.replace(/^Input files:/i, '').split(',').map((item) => item.trim()).filter(Boolean)) {
      if (!isFile(join(filesDir, file))) bad('prompt.md', `input file "${file}" isn't in files/`);
    }
  }

  const gradersDir = join(dir, 'graders');
  const graders = isDir(gradersDir) ? readdirSync(gradersDir).filter((file) => file.endsWith('.md')).sort() : [];
  if (!graders.length) bad('graders', 'needs at least one grader; a case without one fails to load');
  for (const file of graders) {
    const where = `graders/${file}`;
    if (!/^\d{2}-[a-z0-9]+(-[a-z0-9]+)*\.md$/.test(file)) bad(where, 'name graders NN-few-words.md, such as 01-runs-the-tests.md, so they keep their order');
    const parsed = parseFrontmatter(read(`${base}/${where}`));
    if (!parsed.data) {
      bad(where, 'needs the block on top (type, focus, weight); without it the grader is silently ignored');
      continue;
    }
    for (const problem of parsed.problems) bad(where, problem);
    if (!GRADER_TYPES.includes(parsed.data.type)) bad(where, `type must be one of: ${GRADER_TYPES.join(', ')}`);
    if (parsed.data.type === 'llm') {
      if (parsed.data.focus !== 'trace') bad(where, 'focus must be trace, so the judge sees what Claude did and not only its last message');
      if (!(Number(parsed.data.weight) > 0)) bad(where, 'weight must be a number above 0');
      const statement = parsed.body.trim();
      if (statement.length < 15) bad(where, 'state one checkable fact about the result, as a full sentence');
      else if (PLACEHOLDER_GRADERS.some((pattern) => pattern.test(statement))) bad(where, 'this is the placeholder grader; replace it with a checkable statement');
    }
  }
  return errors.length === before;
}

// 5. Versions: the plugin, its changelog entry and the README badge agree
const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
if (!/^\d+\.\d+\.\d+$/.test(plugin.version || '')) fail('.claude-plugin/plugin.json', 'version must be x.y.z');
if (!read('CHANGELOG.md').includes(`## [${plugin.version}]`)) {
  fail('CHANGELOG.md', `no "## [${plugin.version}]" entry for the plugin version in .claude-plugin/plugin.json`);
}
const readme = read('README.md');
if (readme.includes('img.shields.io/badge/version-') && !readme.includes(`img.shields.io/badge/version-${plugin.version}-`)) {
  fail('README.md', `the version badge doesn't say ${plugin.version}`);
}

// 6. Generated files. Order: priority, then entry points ("all"), the phases in task order, setup last.
const DISPLAY_ORDER = ['all', ...PHASES, 'setup'];
const rank = (list, value) => (list.indexOf(value) === -1 ? 99 : list.indexOf(value));
const skills = [...cards].sort((a, b) => rank(PRIORITIES, a.priority) - rank(PRIORITIES, b.priority)
  || rank(DISPLAY_ORDER, a.phase) - rank(DISPLAY_ORDER, b.phase)
  || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const sentence = (text) => text.replace(/^Use when /, '').replace(/\.$/, '');
const firstSentence = (text) => (text.match(/^.*?[.!?](?=\s|$)/) || [text])[0];
const codeList = (items) => items.map((item) => `\`${item}\``).join(', ');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((row) => `| ${row.map(cell).join(' | ')} |`)].join('\n');

const readmeTable = [
  '| Skill | What it does | Priority | Version |',
  '|---|---|---|---|',
  ...skills.map((s) => `| [\`/${s.name}\`](${s.path}) | ${cell(firstSentence(s.summary))} | ${s.priority} | ${s.version} |`),
].join('\n');

const routedSkill = (skill) => {
  if (skill.step === false) return skill.note;
  const tags = skill.tags || [];
  if (!tags.length) return `any ${skill.phase} step`;
  return `${tags.join(', ')} tasks${skill.default ? `, and any ${skill.phase} step` : ''}`;
};
const credits = Object.entries(rules.sources || {}).filter(([, source]) => !source.builtin)
  .map(([name, source]) => `[${name}](${source.url}) (${source.license})`).join(', ');

const registry = `# Full registry

The skills Full routes to. /full-skill-names, /full-finder and /full-creator read this file; /full-auto and /full-skills get the same data from the router, \`scripts/route.mjs\`.

Generated by \`node scripts/catalog.mjs\` from the Skill Cards and \`routing.json\`. Edit those, not this file.

## Full pack

${table(['Skill', 'Phase', 'Risk', 'Depends on', 'Use when'], skills.map((s) => [s.name, s.phase, s.risk, s.dependsOn.join(', ') || 'none', sentence(s.triggers)]))}

## Other skills Full routes to

Built-in skills come with Claude Code, and which ones you have depends on your version: use one only when it's in your skill list. The others install separately, and only with the user's yes.

${table(['Skill', 'From', 'Phase', 'Runs for', 'Install'], rules.skills.map((s) => [s.name, s.from, s.phase, routedSkill(s), s.install ? `\`${s.install}\`` : 'comes with Claude Code']))}

External skills belong to their authors and keep their own licenses: ${credits}.

## Adding a skill

See [CONTRIBUTING.md](CONTRIBUTING.md).
`;

const signalAdds = (intent) => {
  const parts = [];
  if ((intent.phases || []).length) parts.push(intent.phases.join(', '));
  if ((intent['with-build'] || []).length) parts.push(`${intent['with-build'].join(', ')}, when the task builds something`);
  if (intent.risk) parts.push(`at least ${intent.risk} risk`);
  if ((intent.drops || []).length) parts.push(`drops the ${intent.drops.join(', ')} tag`);
  return parts.join('; ') || 'only its tags';
};
const stackSignals = (stack) => {
  let files = [...(stack.files || []), ...(stack.extensions || []).map((extension) => `any ${extension} file`)].join(', or ');
  if (files && stack.depth) files += `, up to ${stack.depth} folders deep`;
  const contents = (stack.contains || []).map(([file, text]) => `${file} mentions ${text}`).join(', or ');
  let text = [files, contents].filter(Boolean).join(', or ');
  if ((stack.unless || []).length) text += `; not when ${stack.unless.map((id) => rules.stacks.find((other) => other.id === id)?.label || id).join(' or ')} is found`;
  return text;
};

const routingDoc = `# Full routing rules

How /full-auto and /full-skills turn a task into a plan. The router, \`scripts/route.mjs\`, applies these rules; read them yourself only when it can't run.

Generated from \`routing.json\` by \`node scripts/catalog.mjs\`. Edit that file, not this one.

## 1. Find the stack

Look for these signals in the project folder. Every match is part of the stack.

${table(['Stack', 'Signals'], rules.stacks.map((stack) => [stack.label, stackSignals(stack)]))}

## 2. Read the task

Match the task's words, in English: whole words only, and a * matches any ending. Each signal adds its phases and tags.

${table(['Signal', 'Words', 'Adds', 'Tags'], rules.intents.map((intent) => [intent.id, codeList(intent.words), signalAdds(intent), (intent.tags || []).join(', ') || 'none']))}

- No signal adds a phase: understand, build and verify, with low or medium confidence.
- A plan that builds, designs or ships also gets verify. Understand always comes first.
- A signal with a risk raises the phases it adds, other than understand and verify, to at least that risk.
- A signal can drop a tag that another signal added: docs and marketing work isn't code, so they drop the code tag.
- Confidence: high with two or more matched words, medium with one, low with none.
- Strict mode (/full-skills) lists all six phases and marks the ones the task gives no sign of needing as skip, with the reason. It plans every task that builds something.

## 3. Phases

Always in this order. A step's gate must hold before the next step starts.

${table(['Phase', 'Risk', 'Gate'], rules.phases.map((phase) => [phase.id, phase.risk, phase.gate]))}

## 4. Choose the skills for each step

- **Use:** the always-on skills in their phase (${codeList(rules['always-on'] || [])}), and every skill a chosen skill depends on.
- **Pick:** the step's candidates, best first. A skill made for the detected stack scores 4, each task tag it serves 2, a Full skill 1. When any candidate serves a task tag, or is made for the detected stack, the general ones drop out. Run the first one that's installed; with none installed, do the step directly.
- **Candidates:** the Full pack and the skills in registry.md for that phase, minus any that the project's \`.claude/full.json\` leaves out.
- **Selection:** always-on skills stay on whatever \`.claude/full.json\` says, and so do the skills a selected skill depends on.
- **Risk:** a step's risk is the highest of its phase and its skills. High means: wait for the user's yes before acting.
- **Conflicts:** two skills that conflict never run in the same task; the later pick gives way.
`;

const catalog = `${JSON.stringify({
  note: 'Generated by scripts/catalog.mjs from each SKILL.md. Do not edit by hand.',
  plugin: { name: plugin.name, version: plugin.version },
  skills: skills.map((s) => ({
    name: s.name,
    command: `/${s.name}`,
    summary: s.summary,
    triggers: s.triggers,
    capabilities: s.capabilities,
    doneWhen: s.doneWhen,
    dependsOn: s.dependsOn,
    conflictsWith: s.conflictsWith,
    appliesTo: s.appliesTo,
    tags: s.tags,
    phase: s.phase,
    priority: s.priority,
    risk: s.risk,
    status: s.status,
    version: s.version,
    author: s.author,
    license: s.license,
    tests: s.tests,
    path: s.path,
  })),
}, null, 2)}\n`;

function inject(text, path, [start, end], content) {
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) {
    fail(path, `missing the ${start} and ${end} markers`);
    return text;
  }
  return `${text.slice(0, from + start.length)}\n${content}\n${text.slice(to)}`;
}

let example = '';
try {
  const plan = route({ task: EXAMPLE.task, project: join(ROOT, EXAMPLE.project), root: ROOT });
  example = `\`\`\`\n$ node scripts/route.mjs --format text --task '${EXAMPLE.task}'\n${renderText(plan)}\n\`\`\``;
} catch (error) {
  fail('README.md', `the router failed on the README example: ${error.message}`);
}

const outputs = {
  'docs/catalog.json': catalog,
  'README.md': inject(inject(readme, 'README.md', MARKERS.catalog, readmeTable), 'README.md', MARKERS.example, example),
  'registry.md': registry,
  'routing.md': routingDoc,
};

if (errors.length) {
  console.error(`✗ ${errors.length} problem${errors.length === 1 ? '' : 's'} found:\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

if (CHECK) {
  const stale = Object.entries(outputs)
    .filter(([path, content]) => !isFile(join(ROOT, path)) || read(path) !== content)
    .map(([path]) => path);
  if (stale.length) {
    console.error(`✗ Out of date: ${stale.join(', ')}. Run: node scripts/catalog.mjs`);
    process.exit(1);
  }
  const tests = cards.reduce((sum, card) => sum + card.tests, 0);
  console.log(`✓ ${cards.length} skills and ${tests} test cases valid, ${rules.stacks.length} stacks and ${rules.intents.length} task signals in the routing rules, catalog up to date`);
} else {
  for (const [path, content] of Object.entries(outputs)) writeFileSync(join(ROOT, path), content);
  console.log(`✓ ${cards.length} skills checked; wrote ${Object.keys(outputs).join(', ')}`);
}
