#!/usr/bin/env node
// Full's router: turns a task into a plan. For every step it gives the skills to use or pick from,
// the reason, the risk and the gate that closes it.
//
//   node scripts/route.mjs --task 'add a contact form' [--project DIR] [--mode adaptive|strict]
//                          [--data DIR] [--format json|text]
//
// The same task in the same project always gives the same plan. The rules live in routing.json.
// No dependencies: Node.js 18 or newer, on Windows, macOS and Linux.

import { realpathSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASES, RISKS, readText, isDir, isFile, readCards, readRouting, readMySkills, detectStacks,
  findCycle, dependenciesOf, orderByDependencies, wordPattern, normalizeTask,
} from './lib/full.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODES = ['adaptive', 'strict'];
const FORMATS = ['json', 'text'];
const BUILDING = ['build', 'design', 'ship'];
const MAX_PICKS = 3;

const USAGE = `Usage: node scripts/route.mjs --task '<task, in English>' [options]

  --project DIR    the project to route for (default: the current folder)
  --mode MODE      adaptive (default): only the phases the task needs
                   strict: every phase, in order, with the ones it doesn't need marked skip
  --data DIR       Full's data folder, to include the skills in my-skills.md
  --format FORMAT  json (default) or text`;

export class RouteError extends Error {}

const highest = (risks) => risks.reduce((top, risk) => (RISKS.indexOf(risk) > RISKS.indexOf(top) ? risk : top), 'low');
const quoteWords = (words) => words.map((word) => `"${word}"`).join(', ');
const plain = (name) => String(name).trim().toLowerCase().replace(/^\//, '');

/** Does an entry of .claude/full.json select this skill? Matches the name, the part after "plugin:", or the pack. */
function selects(entry, name, from) {
  const wanted = plain(entry);
  const full = plain(name);
  return wanted === full || wanted === full.split(':').pop() || (from !== undefined && wanted === plain(from));
}

function readSelection(projectDir, cards, rules, graph, warnings) {
  const file = '.claude/full.json';
  const everything = { mode: 'full', file: null };
  if (!projectDir || !isFile(join(projectDir, file))) return everything;
  let json;
  try {
    json = JSON.parse(readText(join(projectDir, file)));
  } catch (error) {
    warnings.push(`${file} isn't valid JSON (${error.message}), so every skill is available`);
    return everything;
  }
  if (!json || json.mode !== 'selected') return { mode: 'full', file };
  if (!Array.isArray(json.skills)) {
    warnings.push(`${file} says "mode": "selected" but has no "skills" list, so every skill is available`);
    return { mode: 'full', file };
  }
  const chosen = json.skills.map(String);
  const added = [];
  const has = (name) => chosen.some((entry) => selects(entry, name)) || added.some((item) => item.skill === name);
  for (const name of rules['always-on'] || []) {
    if (!has(name)) added.push({ skill: name, why: 'always on' });
  }
  const cardNames = new Set(cards.map((card) => card.name));
  const fullSkills = [...chosen.filter((entry) => cardNames.has(entry)), ...added.map((item) => item.skill)];
  for (const [dependency, neededBy] of dependenciesOf(fullSkills, graph)) {
    if (!has(dependency)) added.push({ skill: dependency, why: `needed by ${neededBy}` });
  }
  const unknown = chosen.filter((entry) => !cardNames.has(entry)
    && !(rules.skills || []).some((skill) => selects(entry, skill.name, skill.from)));
  return { mode: 'selected', file, skills: [...chosen, ...added.map((item) => item.skill)], added, unknown };
}

export function route({ task, project = process.cwd(), mode = 'adaptive', data = null, root = ROOT } = {}) {
  if (!MODES.includes(mode)) throw new RouteError(`unknown mode "${mode}": use ${MODES.join(' or ')}`);
  if (!task || !String(task).trim()) throw new RouteError('no task given: pass it with --task');

  const rules = readRouting(root);
  const { cards } = readCards(root);
  const plugin = JSON.parse(readText(join(root, '.claude-plugin', 'plugin.json')));
  const graph = new Map(cards.map((card) => [card.name, card.dependsOn]));
  const cycle = findCycle(graph);
  if (cycle) throw new RouteError(`dependency cycle between skills: ${cycle.join(' -> ')}. Fix their depends-on fields.`);

  const warnings = [];
  const phaseRules = new Map(rules.phases.map((phase) => [phase.id, phase]));
  const intents = new Map(rules.intents.map((intent) => [intent.id, intent]));
  const cardByName = new Map(cards.map((card) => [card.name, card]));

  // 1. What the task asks for
  const text = normalizeTask(task);
  const signals = [];
  for (const intent of rules.intents) {
    const words = intent.words.filter((word) => wordPattern(word).test(text));
    if (words.length) signals.push({ signal: intent.id, words });
  }
  const matched = new Set(signals.flatMap((signal) => signal.words));
  const confidence = matched.size >= 2 ? 'high' : matched.size === 1 ? 'medium' : 'low';
  const dropped = new Set(signals.flatMap((signal) => intents.get(signal.signal).drops || []));
  const tags = [...new Set(signals.flatMap((signal) => intents.get(signal.signal).tags || []))]
    .filter((tag) => !dropped.has(tag)).sort();

  const reasons = new Map(); // phase -> the signals that asked for it
  const add = (phase, signal) => {
    if (!reasons.has(phase)) reasons.set(phase, []);
    if (signal && !reasons.get(phase).includes(signal)) reasons.get(phase).push(signal);
  };
  for (const signal of signals) for (const phase of intents.get(signal.signal).phases || []) add(phase, signal);
  const guessed = reasons.size === 0;
  if (guessed) for (const phase of ['understand', 'build', 'verify']) add(phase, null);
  if (reasons.has('build')) {
    for (const signal of signals) for (const phase of intents.get(signal.signal)['with-build'] || []) add(phase, signal);
  }
  const builds = BUILDING.some((phase) => reasons.has(phase));
  if (builds) add('verify', null);
  add('understand', null);

  // A signal with a risk, such as deleting files, raises every phase it adds to at least that risk
  const riskFloor = new Map();
  for (const signal of signals) {
    const intent = intents.get(signal.signal);
    if (!intent.risk) continue;
    for (const phase of [...(intent.phases || []), ...(intent['with-build'] || [])]) {
      if (phase === 'understand' || phase === 'verify') continue;
      riskFloor.set(phase, highest([riskFloor.get(phase) || 'low', intent.risk]));
    }
  }

  const whyRun = (phase) => {
    const asked = reasons.get(phase) || [];
    if (phase === 'understand' && builds) return 'always first: read before you change anything';
    if (phase === 'verify' && (reasons.has('build') || reasons.has('design'))) return 'always after building: done means verified';
    if (phase === 'verify' && builds) return 'check that it works before it ships';
    if (asked.length) return asked.map((signal) => `${signal.signal}: ${quoteWords(signal.words)}`).join('; ');
    if (phase === 'plan') return 'strict mode plans every task that builds something';
    if (!guessed) return 'always first';
    return signals.length ? 'the task names no kind of work, so the usual steps' : 'no clear signal in the task, so the usual steps';
  };
  const whySkip = {
    plan: 'nothing to build, so nothing to plan',
    build: 'the task asks for no change',
    design: 'no sign of user-facing work in the task',
    verify: 'nothing is built',
    ship: "the task doesn't ask to deploy, release or publish",
  };
  const runs = (phase) => reasons.has(phase) || (mode === 'strict' && phase === 'plan' && builds);

  // 2. The project
  const projectDir = project ? resolve(project) : process.cwd();
  let stack = [];
  if (isDir(projectDir)) stack = detectStacks(projectDir, rules.stacks);
  else warnings.push(`project folder not found: ${project}`);
  const stackIds = new Set(stack.map((item) => item.id));
  const stackLabel = (ids) => stack.filter((item) => ids.includes(item.id)).map((item) => item.label).join(', ');

  const selection = readSelection(isDir(projectDir) ? projectDir : null, cards, rules, graph, warnings);
  const allowed = (name, from) => selection.mode === 'full' || selection.skills.some((entry) => selects(entry, name, from));

  // 3. The skills that could run each step
  const candidates = [
    ...cards.filter((card) => PHASES.includes(card.phase)).map((card) => ({
      name: card.name,
      from: 'Full',
      phase: card.phase,
      tags: card.tags,
      general: card.tags.length === 0,
      appliesTo: card.appliesTo,
      risk: card.risk || 'medium',
      conflictsWith: card.conflictsWith,
      order: 0,
    })),
    ...(rules.skills || []).filter((skill) => skill.step !== false && PHASES.includes(skill.phase)).map((skill, index) => ({
      name: skill.name,
      from: skill.from,
      phase: skill.phase,
      tags: skill.tags || [],
      general: !(skill.tags || []).length || skill.default === true,
      appliesTo: skill['applies-to'] || [],
      risk: skill.risk || 'medium',
      conflictsWith: skill['conflicts-with'] || [],
      install: skill.install,
      order: index + 1,
    })),
  ];
  const conflictsOf = new Map(candidates.map((candidate) => [candidate.name, candidate.conflictsWith]));
  for (const card of cards) if (!conflictsOf.has(card.name)) conflictsOf.set(card.name, card.conflictsWith);
  const clash = (a, b) => (conflictsOf.get(a) || []).includes(b) || (conflictsOf.get(b) || []).includes(a);

  const fits = (candidate) => !candidate.appliesTo.length || candidate.appliesTo.includes('any')
    || candidate.appliesTo.some((id) => stackIds.has(id));
  const madeForStack = (candidate) => candidate.appliesTo.length > 0 && !candidate.appliesTo.includes('any')
    && candidate.appliesTo.some((id) => stackIds.has(id));
  const servedTags = (candidate) => candidate.tags.filter((tag) => tags.includes(tag));
  const score = (candidate) => (madeForStack(candidate) ? 4 : 0) + 2 * servedTags(candidate).length
    + (candidate.from === 'Full' ? 1 : 0);
  const sourceRank = (candidate) => (candidate.from === 'Full' ? 0 : candidate.from === 'Claude Code' ? 1 : 2);
  const explain = (candidate) => {
    const parts = [];
    if (madeForStack(candidate)) parts.push(`made for ${stackLabel(candidate.appliesTo)}`);
    const served = servedTags(candidate);
    if (served.length) parts.push(`serves ${served.join(', ')} tasks`);
    if (!parts.length) parts.push(`general ${candidate.phase} skill`);
    if (candidate.from === 'Full') parts.push('a Full skill with test cases');
    return parts.join('; ');
  };

  const leftOut = new Set();
  const mySkills = data ? readMySkills(data) : [];
  const steps = [];
  for (const phase of PHASES) {
    if (mode === 'adaptive' && !runs(phase)) continue;
    const rule = phaseRules.get(phase);
    const step = {
      phase,
      status: runs(phase) ? 'run' : 'skip',
      why: runs(phase) ? whyRun(phase) : whySkip[phase],
      risk: rule.risk,
      confirm: false,
      gate: rule.gate,
      use: [],
      pick: [],
      yours: [],
    };
    steps.push(step);
    if (step.status === 'skip') continue;

    for (const name of rules['always-on'] || []) {
      const card = cardByName.get(name);
      if (card && card.phase === phase) step.use.push({ skill: name, from: 'Full', why: 'always on', risk: card.risk || 'medium' });
    }
    const eligible = candidates.filter((candidate) => candidate.phase === phase && fits(candidate)
      && !step.use.some((entry) => entry.skill === candidate.name));
    // Specific skills (serving a task tag, or general skills made for this stack) beat general ones
    const specific = eligible.filter((candidate) => servedTags(candidate).length > 0
      || (candidate.general && madeForStack(candidate)));
    const pool = (specific.length ? specific : eligible.filter((candidate) => candidate.general))
      .filter((candidate) => {
        if (allowed(candidate.name, candidate.from)) return true;
        leftOut.add(candidate.name);
        return false;
      })
      .sort((a, b) => score(b) - score(a) || sourceRank(a) - sourceRank(b) || a.order - b.order
        || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    step.pick = pool.slice(0, MAX_PICKS).map((candidate) => ({
      skill: candidate.name,
      from: candidate.from,
      why: explain(candidate),
      score: score(candidate),
      risk: candidate.risk,
      ...(candidate.install ? { install: candidate.install } : {}),
    }));
    step.yours = mySkills
      .filter((skill) => skill.phase === phase && allowed(skill.name))
      .map((skill) => ({ skill: skill.name, why: skill.useWhen || 'your own skill for this phase' }));
  }

  // 4. Dependencies: a chosen Full skill brings the step skills it depends on into their own phase
  const stepFor = (phase) => steps.find((step) => step.phase === phase);
  const chosenNames = () => steps.filter((step) => step.status === 'run')
    .flatMap((step) => [...step.use.map((entry) => entry.skill), ...(step.pick[0] ? [step.pick[0].skill] : [])]);
  for (const [dependency, neededBy] of dependenciesOf(chosenNames().filter((name) => cardByName.has(name)), graph)) {
    const card = cardByName.get(dependency);
    if (!card || !PHASES.includes(card.phase)) continue;
    let step = stepFor(card.phase);
    if (!step) {
      const rule = phaseRules.get(card.phase);
      step = { phase: card.phase, status: 'run', why: `needed by ${neededBy}`, risk: rule.risk, confirm: false, gate: rule.gate, use: [], pick: [], yours: [] };
      steps.push(step);
      steps.sort((a, b) => PHASES.indexOf(a.phase) - PHASES.indexOf(b.phase));
    } else if (step.status === 'skip') {
      Object.assign(step, { status: 'run', why: `needed by ${neededBy}` });
    }
    if (!step.use.some((entry) => entry.skill === dependency)) {
      step.use.push({ skill: dependency, from: 'Full', why: `needed by ${neededBy}`, risk: card.risk || 'medium' });
      step.pick = step.pick.filter((entry) => entry.skill !== dependency);
    }
  }
  for (const step of steps) {
    const order = orderByDependencies(step.use.map((entry) => entry.skill), graph);
    step.use.sort((a, b) => order.indexOf(a.skill) - order.indexOf(b.skill));
  }

  // 5. Conflicts: skills that conflict never run in the same task; the later pick gives way
  for (let round = 0; round < 20; round += 1) {
    const chosen = steps.filter((step) => step.status === 'run').flatMap((step) => [
      ...step.use.map((entry) => ({ step, name: entry.skill, fixed: true })),
      ...(step.pick[0] ? [{ step, name: step.pick[0].skill, fixed: false }] : []),
    ]);
    let found = null;
    for (let i = 0; i < chosen.length && !found; i += 1) {
      for (let j = i + 1; j < chosen.length && !found; j += 1) {
        if (clash(chosen[i].name, chosen[j].name)) found = [chosen[i], chosen[j]];
      }
    }
    if (!found) break;
    const [first, second] = found;
    const drop = !second.fixed ? second : !first.fixed ? first : null;
    if (!drop) {
      warnings.push(`${first.name} and ${second.name} conflict but are both required; fix their Skill Cards`);
      break;
    }
    const keep = drop === second ? first : second;
    drop.step.pick.shift();
    warnings.push(`${drop.name} conflicts with ${keep.name}, so it was left out of the ${drop.step.phase} step`);
  }

  // 6. Risk: the highest of the phase and its skills; high waits for the user's yes
  for (const step of steps) {
    if (step.status !== 'run') continue;
    step.risk = highest([phaseRules.get(step.phase).risk, riskFloor.get(step.phase) || 'low',
      ...step.use.map((entry) => entry.risk), ...step.pick.map((entry) => entry.risk)]);
    step.confirm = step.risk === 'high';
  }

  return {
    router: `full ${plugin.version}`,
    mode,
    task: String(task).trim(),
    confidence,
    signals,
    tags,
    stack,
    selection: { ...selection, leftOut: [...leftOut].sort() },
    steps: steps.map((step, index) => ({ n: index + 1, ...step })),
    warnings,
  };
}

/** The plan as a few lines a person can read. */
export function renderText(plan) {
  const lines = [];
  const selection = plan.selection.mode === 'full'
    ? `every skill${plan.selection.file ? ` (${plan.selection.file})` : ' (no .claude/full.json)'}`
    : `${plan.selection.skills.join(', ')} (${plan.selection.file})`;
  lines.push(`Full route: ${plan.mode}, confidence ${plan.confidence}`);
  lines.push(`Task:    ${plan.task}`);
  lines.push(`Stack:   ${plan.stack.length ? plan.stack.map((item) => `${item.label} (${item.evidence})`).join(', ') : 'nothing detected'}`);
  lines.push(`Signals: ${plan.signals.length ? plan.signals.map((item) => `${item.signal} (${item.words.join(', ')})`).join('; ') : 'none'}`);
  lines.push(`Skills:  ${selection}`);
  if (plan.selection.leftOut.length) lines.push(`         left out by ${plan.selection.file}: ${plan.selection.leftOut.join(', ')}`);
  lines.push('');
  for (const step of plan.steps) {
    const head = `${String(step.n).padStart(2)}. ${step.phase.padEnd(12)}`;
    if (step.status === 'skip') {
      lines.push(`${head}skip: ${step.why}`);
      continue;
    }
    const parts = [];
    if (step.use.length) parts.push(`use ${step.use.map((entry) => `${entry.skill} (${entry.why})`).join(', ')}`);
    if (step.pick.length) parts.push(`pick the first installed: ${step.pick.map((entry) => entry.skill).join(', ')}`);
    if (step.yours.length) parts.push(`yours: ${step.yours.map((entry) => entry.skill).join(', ')}`);
    if (!step.use.length && !step.pick.length && !step.yours.length) parts.push('no skill needed, do it directly');
    lines.push(`${head}${parts.join('; ')}`);
    lines.push(`${' '.repeat(16)}why: ${step.why}. Risk ${step.risk}${step.confirm ? ": wait for the user's yes" : ''}.`);
    if (plan.mode === 'strict') lines.push(`${' '.repeat(16)}gate: ${step.gate}`);
  }
  const installs = new Map(); // command -> the picks it installs
  for (const step of plan.steps) {
    for (const entry of step.pick) {
      if (!entry.install) continue;
      if (!installs.has(entry.install)) installs.set(entry.install, []);
      if (!installs.get(entry.install).includes(entry.skill)) installs.get(entry.install).push(entry.skill);
    }
  }
  if (installs.size) {
    lines.push('', "Install commands, for picks that aren't installed (only with the user's yes):");
    for (const [command, skills] of installs) lines.push(`  ${skills.join(', ')}: ${command}`);
  }
  for (const warning of plan.warnings) lines.push('', `Warning: ${warning}`);
  return lines.join('\n');
}

function parseArgs(argv) {
  const options = { format: 'json', mode: 'adaptive' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    const key = { '--task': 'task', '--project': 'project', '--mode': 'mode', '--data': 'data', '--format': 'format', '--root': 'root' }[arg];
    if (!key) throw new RouteError(`unknown option "${arg}"`);
    if (i + 1 >= argv.length) throw new RouteError(`${arg} needs a value`);
    i += 1;
    options[key] = argv[i];
  }
  return options;
}

function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(USAGE);
      return;
    }
    if (!FORMATS.includes(options.format)) throw new RouteError(`unknown format "${options.format}": use json or text`);
    const plan = route({
      task: options.task,
      project: options.project || process.cwd(),
      mode: options.mode,
      data: options.data || null,
      root: options.root ? resolve(options.root) : ROOT,
    });
    console.log(options.format === 'text' ? renderText(plan) : JSON.stringify(plan, null, 2));
  } catch (error) {
    console.error(`route.mjs: ${error.message}`);
    if (error instanceof RouteError) console.error(`\n${USAGE}`);
    process.exitCode = 2;
  }
}

const samePath = (a, b) => {
  try {
    const left = realpathSync(a);
    const right = realpathSync(b);
    return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right;
  } catch {
    return false;
  }
};
if (process.argv[1] && samePath(process.argv[1], fileURLToPath(import.meta.url))) main();
