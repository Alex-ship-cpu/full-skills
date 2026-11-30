#!/usr/bin/env node
// Checks every Skill Card and regenerates the catalog from them.
//
//   node scripts/catalog.mjs          check the cards, then write docs/catalog.json and the tables
//   node scripts/catalog.mjs --check  check the cards and fail if the catalog is out of date (CI)
//
// No dependencies: runs on any Node.js 18 or newer, on Windows, macOS and Linux.

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

const PORTABLE_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];
const REQUIRED_META = ['version', 'phase', 'priority', 'status', 'depends-on', 'author'];
const PHASES = ['understand', 'plan', 'build', 'design', 'verify', 'ship', 'setup', 'all'];
const PRIORITIES = ['core', 'recommended', 'optional'];
const STATUSES = ['stable', 'beta', 'experimental'];
const MIN_EVALS = 2;
const START = '<!-- catalog:start -->';
const END = '<!-- catalog:end -->';

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const read = (path) => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');
const isDir = (path) => existsSync(path) && statSync(path).isDirectory();

// Frontmatter is kept to simple "key: value" lines plus one nested "metadata:" map,
// so this small parser reads it exactly and no YAML library is needed.
function parseFrontmatter(text, where) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    fail(where, 'missing frontmatter between --- lines at the top of the file');
    return { data: {}, body: text };
  }
  const data = {};
  let parent = null;
  for (const line of match[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon === -1) {
      fail(where, `can't read frontmatter line "${line}"`);
      continue;
    }
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    const quoted = /^(".*"|'.*')$/.test(value);
    if (quoted) value = value.slice(1, -1);
    else if (/: | #/.test(value)) fail(where, `"${key}" contains ": " or " #"; put the value in quotes`);
    if (/^\s/.test(line)) {
      if (!parent) fail(where, `indented line "${line.trim()}" has no parent key`);
      else data[parent][key] = value;
    } else if (value === '' && !quoted) {
      data[key] = {};
      parent = key;
    } else {
      data[key] = value;
      parent = null;
    }
  }
  return { data, body: match[2] };
}

function bullets(body, heading) {
  const lines = body.split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return [];
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    if (line.startsWith('- ')) items.push(line.slice(2).trim());
  }
  return items;
}

function countEvals(name) {
  const dir = join(ROOT, 'evals', name);
  if (!isDir(dir)) return 0;
  return readdirSync(dir).filter((entry) => {
    const cases = join(dir, entry);
    const graders = join(cases, 'graders');
    return isDir(cases) && existsSync(join(cases, 'prompt.md')) && isDir(graders)
      && readdirSync(graders).some((file) => file.endsWith('.md'));
  }).length;
}

// 1. Read every skill
const skills = [];
for (const folder of readdirSync(join(ROOT, 'skills')).sort()) {
  const file = `skills/${folder}/SKILL.md`;
  if (!existsSync(join(ROOT, file))) continue;
  const { data, body } = parseFrontmatter(read(file), file);
  const meta = typeof data.metadata === 'object' ? data.metadata : {};
  const description = data.description || '';
  const useWhen = description.indexOf('Use when');

  for (const key of Object.keys(data)) {
    if (!PORTABLE_KEYS.includes(key)) fail(file, `"${key}" isn't a portable frontmatter field (allowed: ${PORTABLE_KEYS.join(', ')})`);
  }
  if (data.name !== folder) fail(file, `name "${data.name}" must match its folder "${folder}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(folder) || folder.length > 64) fail(file, 'name must be kebab-case, at most 64 characters');
  if (/claude|anthropic/.test(folder)) fail(file, 'name must not contain "claude" or "anthropic"');
  if (!description) fail(file, 'description is missing');
  if (description.length > 1024) fail(file, `description is ${description.length} characters; the limit is 1024`);
  if (/[<>]/.test(description)) fail(file, 'description must not contain < or >');
  if (useWhen === -1) fail(file, 'description needs a "Use when ..." clause: it is how Claude knows when to load the skill');
  if (!data.license) fail(file, 'license is missing');
  for (const key of REQUIRED_META) if (!meta[key]) fail(file, `metadata.${key} is missing`);
  if (meta.version && !/^\d+\.\d+\.\d+$/.test(meta.version)) fail(file, `metadata.version "${meta.version}" isn't semantic versioning (x.y.z)`);
  if (meta.phase && !PHASES.includes(meta.phase)) fail(file, `metadata.phase must be one of: ${PHASES.join(', ')}`);
  if (meta.priority && !PRIORITIES.includes(meta.priority)) fail(file, `metadata.priority must be one of: ${PRIORITIES.join(', ')}`);
  if (meta.status && !STATUSES.includes(meta.status)) fail(file, `metadata.status must be one of: ${STATUSES.join(', ')}`);

  const capabilities = bullets(body, 'Capabilities');
  if (capabilities.length < 2) fail(file, 'add a "## Capabilities" section with at least two bullets');
  const lines = body.split('\n').length;
  if (lines > 300) fail(file, `body is ${lines} lines; keep it under 300 and move reference material to separate files`);
  const evals = countEvals(folder);
  if (evals < MIN_EVALS) fail(`evals/${folder}`, `needs at least ${MIN_EVALS} test cases (found ${evals})`);

  const dependsOn = !meta['depends-on'] || meta['depends-on'] === 'none'
    ? [] : meta['depends-on'].split(',').map((name) => name.trim()).filter(Boolean);

  skills.push({
    name: folder,
    command: `/${folder}`,
    summary: (useWhen === -1 ? description : description.slice(0, useWhen)).trim(),
    triggers: useWhen === -1 ? '' : description.slice(useWhen).trim(),
    capabilities,
    dependsOn,
    phase: meta.phase || '',
    priority: meta.priority || '',
    status: meta.status || '',
    version: meta.version || '',
    author: meta.author || '',
    license: data.license || '',
    tests: evals,
    path: file,
  });
}

if (skills.length === 0) fail('skills/', 'no skills found');
const names = new Set(skills.map((skill) => skill.name));
for (const skill of skills) {
  for (const dependency of skill.dependsOn) {
    if (!names.has(dependency)) fail(skill.path, `depends-on "${dependency}" isn't a skill in this repo`);
    if (dependency === skill.name) fail(skill.path, "a skill can't depend on itself");
  }
}

// 2. Plugin version must have a changelog entry
const plugin = JSON.parse(read('.claude-plugin/plugin.json'));
if (!read('CHANGELOG.md').includes(`## [${plugin.version}]`)) {
  fail('CHANGELOG.md', `no "## [${plugin.version}]" entry for the plugin version in .claude-plugin/plugin.json`);
}

// 3. Build the outputs: priority first, then entry points ("all"), the phases in task order, and setup last
const DISPLAY_ORDER = ['all', 'understand', 'plan', 'build', 'design', 'verify', 'ship', 'setup'];
const rank = (list, value) => (list.indexOf(value) === -1 ? 99 : list.indexOf(value));
skills.sort((a, b) => rank(PRIORITIES, a.priority) - rank(PRIORITIES, b.priority)
  || rank(DISPLAY_ORDER, a.phase) - rank(DISPLAY_ORDER, b.phase)
  || a.name.localeCompare(b.name));

const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const sentence = (text) => text.replace(/^Use when /, '').replace(/\.$/, '');
const firstSentence = (text) => (text.match(/^.*?[.!?](?=\s|$)/) || [text])[0];

const readmeTable = [
  '| Skill | What it does | Priority | Version |',
  '|---|---|---|---|',
  ...skills.map((s) => `| [\`${s.command}\`](${s.path}) | ${cell(firstSentence(s.summary))} | ${s.priority} | ${s.version} |`),
].join('\n');

const registryTable = [
  '| Skill | Phase | Priority | Depends on | Use when |',
  '|---|---|---|---|---|',
  ...skills.map((s) => `| ${s.name} | ${s.phase} | ${s.priority} | ${s.dependsOn.join(', ') || 'none'} | ${cell(sentence(s.triggers))} |`),
].join('\n');

const catalog = `${JSON.stringify({
  note: 'Generated by scripts/catalog.mjs from each SKILL.md. Do not edit by hand.',
  plugin: { name: plugin.name, version: plugin.version },
  skills: skills.map(({ path, ...rest }) => ({ ...rest, path })),
}, null, 2)}\n`;

function inject(path, table) {
  const text = read(path);
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    fail(path, `missing the ${START} and ${END} markers`);
    return text;
  }
  return `${text.slice(0, start + START.length)}\n${table}\n${text.slice(end)}`;
}

const outputs = {
  'docs/catalog.json': catalog,
  'README.md': inject('README.md', readmeTable),
  'registry.md': inject('registry.md', registryTable),
};

if (errors.length) {
  console.error(`✗ ${errors.length} problem${errors.length === 1 ? '' : 's'} found:\n`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

if (CHECK) {
  const stale = Object.entries(outputs)
    .filter(([path, content]) => !existsSync(join(ROOT, path)) || read(path) !== content)
    .map(([path]) => path);
  if (stale.length) {
    console.error(`✗ Out of date: ${stale.join(', ')}. Run: node scripts/catalog.mjs`);
    process.exit(1);
  }
  console.log(`✓ ${skills.length} skills, all Skill Cards valid, catalog up to date`);
} else {
  for (const [path, content] of Object.entries(outputs)) writeFileSync(join(ROOT, path), content);
  console.log(`✓ ${skills.length} skills checked; wrote ${Object.keys(outputs).join(', ')}`);
}
