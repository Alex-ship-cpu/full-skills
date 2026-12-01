// Shared by scripts/catalog.mjs and scripts/route.mjs.
// No dependencies: Node.js 18 or newer, on Windows, macOS and Linux.

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The phases a task can go through, in order. */
export const PHASES = ['understand', 'plan', 'build', 'design', 'verify', 'ship'];
/** Phases a Skill Card can declare: the task phases, plus setup (manages Full) and all (runs whole tasks). */
export const CARD_PHASES = [...PHASES, 'setup', 'all'];
export const PRIORITIES = ['core', 'recommended', 'optional'];
export const STATUSES = ['stable', 'beta', 'experimental'];
export const RISKS = ['low', 'medium', 'high'];

export const readText = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
export const isDir = (path) => existsSync(path) && statSync(path).isDirectory();
export const isFile = (path) => existsSync(path) && statSync(path).isFile();

/** "a, b" gives ['a', 'b']; "none" or nothing gives []. */
export const splitList = (value) => (typeof value !== 'string' || value.trim() === 'none'
  ? [] : value.split(',').map((item) => item.trim()).filter(Boolean));

const unquote = (value) => (/^(".*"|'.*')$/.test(value) ? value.slice(1, -1) : value);

/** "[a, b]" gives ['a', 'b']; anything else gives null. */
export function parseFlowList(value) {
  const match = String(value ?? '').trim().match(/^\[(.*)\]$/);
  if (!match) return null;
  return match[1].split(',').map((item) => unquote(item.trim())).filter(Boolean);
}

/**
 * The block between --- lines at the top of a file: "key: value" lines, plus maps one level
 * deep such as "metadata:". Values stay plain text, as the Agent Skills format expects, so this
 * small parser reads them exactly and no YAML library is needed.
 */
export function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---(?:\n([\s\S]*))?$/);
  if (!match) {
    return { data: null, body: text, problems: ['missing the block between --- lines at the top of the file'] };
  }
  const data = {};
  const problems = [];
  let parent = null;
  for (const line of match[1].split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const colon = line.indexOf(':');
    if (colon === -1) {
      problems.push(`can't read the line "${line.trim()}"`);
      continue;
    }
    const key = line.slice(0, colon).trim();
    const raw = line.slice(colon + 1).trim();
    const quoted = /^(".*"|'.*')$/.test(raw);
    const value = quoted ? raw.slice(1, -1) : raw;
    if (!quoted && /: | #/.test(value)) problems.push(`"${key}" contains ": " or " #"; put the value in quotes`);
    if (/^\s/.test(line)) {
      if (!parent) problems.push(`indented line "${line.trim()}" has no parent key`);
      else data[parent][key] = value;
    } else if (value === '' && !quoted) {
      data[key] = {};
      parent = key;
    } else {
      data[key] = value;
      parent = null;
    }
  }
  return { data, body: match[2] || '', problems };
}

/**
 * The part of YAML that case.yaml uses: plain values, "|" blocks and maps one level deep.
 * Keeps each value's raw text too, because quoting matters there.
 */
export function parseCaseYaml(text) {
  const data = {};
  const raw = {};
  const problems = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const match = line.match(/^([A-Za-z_][\w-]*):(?:\s+(.*))?$/);
    if (!match) {
      problems.push(`can't read the line "${line.trim()}"`);
      continue;
    }
    const key = match[1];
    const value = (match[2] || '').trim();
    if (/^[|>][+-]?$/.test(value)) {
      const block = [];
      while (i + 1 < lines.length && (lines[i + 1].trim() === '' || /^\s/.test(lines[i + 1]))) {
        i += 1;
        block.push(lines[i].trim());
      }
      data[key] = block.join('\n').trim();
    } else if (value === '') {
      const map = {};
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) {
        i += 1;
        const entry = lines[i].trim().match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
        if (entry) map[entry[1]] = unquote(entry[2].trim());
        else problems.push(`can't read the line "${lines[i].trim()}"`);
      }
      data[key] = map;
    } else {
      raw[key] = value;
      data[key] = unquote(value);
    }
  }
  return { data, raw, problems };
}

/** The bullets under "## heading", up to the next "## " heading. */
export function sectionBullets(body, heading) {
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

/** Every skills/<folder>/SKILL.md, read into its Skill Card. Problems come back as [file, message]. */
export function readCards(root) {
  const cards = [];
  const problems = [];
  const dir = join(root, 'skills');
  if (!isDir(dir)) return { cards, problems: [['skills/', 'folder not found']] };
  for (const folder of readdirSync(dir).sort()) {
    const path = `skills/${folder}/SKILL.md`;
    if (!isFile(join(root, path))) continue;
    const parsed = parseFrontmatter(readText(join(root, path)));
    for (const problem of parsed.problems) problems.push([path, problem]);
    const data = parsed.data || {};
    const meta = data.metadata && typeof data.metadata === 'object' ? data.metadata : {};
    const description = typeof data.description === 'string' ? data.description : '';
    const useWhen = description.indexOf('Use when');
    cards.push({
      folder,
      path,
      data,
      meta,
      body: parsed.body,
      name: typeof data.name === 'string' ? data.name : '',
      description,
      summary: (useWhen === -1 ? description : description.slice(0, useWhen)).trim(),
      triggers: useWhen === -1 ? '' : description.slice(useWhen).trim(),
      version: meta.version || '',
      phase: meta.phase || '',
      priority: meta.priority || '',
      status: meta.status || '',
      risk: meta.risk || '',
      author: meta.author || '',
      license: typeof data.license === 'string' ? data.license : '',
      dependsOn: splitList(meta['depends-on']),
      appliesTo: splitList(meta['applies-to']),
      tags: splitList(meta.tags),
      conflictsWith: splitList(meta['conflicts-with']),
      capabilities: sectionBullets(parsed.body, 'Capabilities'),
      doneWhen: sectionBullets(parsed.body, 'Done when'),
    });
  }
  return { cards, problems };
}

export const readRouting = (root) => JSON.parse(readText(join(root, 'routing.json')));

/** The first dependency cycle, as a path such as ['a', 'b', 'a'], or null when there is none. */
export function findCycle(graph) {
  const state = new Map();
  const path = [];
  const visit = (node) => {
    if (state.get(node) === 'done') return null;
    if (state.get(node) === 'open') return [...path.slice(path.indexOf(node)), node];
    state.set(node, 'open');
    path.push(node);
    for (const next of graph.get(node) || []) {
      if (!graph.has(next)) continue;
      const cycle = visit(next);
      if (cycle) return cycle;
    }
    path.pop();
    state.set(node, 'done');
    return null;
  };
  for (const node of [...graph.keys()].sort()) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return null;
}

/** Everything the given skills depend on, directly or not, each mapped to the first skill that needs it. */
export function dependenciesOf(names, graph) {
  const needed = new Map();
  const walk = (name) => {
    for (const dependency of graph.get(name) || []) {
      if (names.includes(dependency) || needed.has(dependency)) continue;
      needed.set(dependency, name);
      walk(dependency);
    }
  };
  for (const name of names) walk(name);
  return needed;
}

/** The given skills with each one after the skills it depends on; otherwise in the given order. */
export function orderByDependencies(names, graph) {
  const remaining = [...names];
  const ordered = [];
  while (remaining.length) {
    const ready = remaining.findIndex((name) => (graph.get(name) || [])
      .every((dependency) => dependency === name || !remaining.includes(dependency)));
    ordered.push(...remaining.splice(ready === -1 ? 0 : ready, 1));
  }
  return ordered;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches a whole word or phrase; a trailing * matches any ending, so "fix*" matches fixes and fixing. */
export function wordPattern(word) {
  const prefix = word.endsWith('*');
  const core = escapeRegExp(prefix ? word.slice(0, -1) : word).replace(/ +/g, '\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${core}${prefix ? '' : '(?![\\p{L}\\p{N}])'}`, 'iu');
}

export const normalizeTask = (task) => String(task).toLowerCase().replace(/[‘’]/g, "'");

const SKIP_DIRS = new Set(['node_modules', '.git', 'vendor', 'dist', 'build', 'target', '.venv', 'venv', '__pycache__', '.next', '.cache']);
const MAX_ENTRIES = 5000;

/** Files up to `depth` folders below `dir`, as sorted "a/b/c" paths. Skips dependency and build folders. */
function filesUpTo(dir, depth) {
  const files = [];
  let seen = 0;
  const walk = (relative, level) => {
    let entries;
    try {
      entries = readdirSync(relative ? join(dir, relative) : dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      seen += 1;
      if (seen > MAX_ENTRIES) return;
      const path = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (level < depth && !SKIP_DIRS.has(entry.name)) walk(path, level + 1);
      } else {
        files.push(path);
      }
    }
  };
  walk('', 0);
  return files;
}

/** The stacks in routing.json whose signals match the project, each with the evidence that matched. */
export function detectStacks(projectDir, stacks) {
  const listings = new Map();
  const filesAt = (depth) => {
    if (!listings.has(depth)) listings.set(depth, filesUpTo(projectDir, depth));
    return listings.get(depth);
  };
  const evidenceFor = (stack) => {
    const depth = stack.depth || 0;
    for (const file of stack.files || []) {
      if (isFile(join(projectDir, file))) return file;
      if (depth > 0) {
        const hit = filesAt(depth).find((path) => path.endsWith(`/${file}`));
        if (hit) return hit;
      }
    }
    for (const extension of stack.extensions || []) {
      const hit = filesAt(depth).find((path) => path.toLowerCase().endsWith(extension.toLowerCase()));
      if (hit) return hit;
    }
    for (const [file, text] of stack.contains || []) {
      const path = join(projectDir, file);
      if (isFile(path) && readText(path).includes(text)) return `${file} mentions ${text}`;
    }
    return null;
  };
  const found = [];
  for (const stack of stacks) {
    const evidence = evidenceFor(stack);
    if (evidence) found.push({ id: stack.id, label: stack.label, evidence });
  }
  const ids = new Set(found.map((stack) => stack.id));
  const unless = new Map(stacks.map((stack) => [stack.id, stack.unless || []]));
  return found.filter((stack) => !unless.get(stack.id).some((id) => ids.has(id)));
}

/** Rows of my-skills.md, the table /full-creator and /full-finder keep: | Skill | Phase | Use when | Saved in | */
export function readMySkills(dataDir) {
  const path = join(dataDir, 'my-skills.md');
  if (!isFile(path)) return [];
  const rows = [];
  for (const line of readText(path).split('\n')) {
    const match = line.trim().match(/^\|(.*)\|$/);
    if (!match) continue;
    const cells = match[1].split('|').map((cell) => cell.trim());
    const name = (cells[0] || '').replace(/^`|`$/g, '');
    if (!name || /^:?-+:?$/.test(name) || name.toLowerCase() === 'skill') continue;
    rows.push({ name, phase: (cells[1] || '').toLowerCase(), useWhen: cells[2] || '' });
  }
  return rows;
}
