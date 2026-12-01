import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { route, renderText, RouteError } from '../scripts/route.mjs';
import { ROOT, copyRepo, project, edit, write } from './helpers.mjs';

const ROUTER = join(ROOT, 'scripts', 'route.mjs');
const REACT_APP = { 'package.json': '{ "dependencies": { "react": "^18.3.1" }, "devDependencies": { "vite": "^5.4.0" } }', 'index.html': '<div id="root"></div>' };

const phases = (plan) => plan.steps.map((step) => step.phase);
const step = (plan, phase) => plan.steps.find((item) => item.phase === phase);
const picks = (plan, phase) => step(plan, phase).pick.map((entry) => entry.skill);
const uses = (plan, phase) => step(plan, phase).use.map((entry) => entry.skill);
const stackIds = (plan) => plan.stack.map((item) => item.id);

test('finds React and Vite from package.json, and not a static site', () => {
  const plan = route({ task: 'add a footer', project: project(REACT_APP) });
  assert.deepEqual(stackIds(plan), ['node', 'react', 'vite']);
  assert.equal(plan.stack[1].evidence, 'package.json mentions "react"');
});

test('finds a FiveM resource three folders down in a server', () => {
  const plan = route({ task: 'make the car spawn', project: project({ 'resources/[local]/garage/fxmanifest.lua': "fx_version 'cerulean'" }) });
  assert.deepEqual(stackIds(plan), ['fivem']);
  assert.equal(plan.stack[0].evidence, 'resources/[local]/garage/fxmanifest.lua');
});

test('finds .NET from a .csproj file, and nothing in an empty folder', () => {
  assert.deepEqual(stackIds(route({ task: 'add logging', project: project({ 'App.csproj': '<Project />' }) })), ['dotnet']);
  assert.deepEqual(route({ task: 'add logging', project: project() }).stack, []);
});

test('a contact form gets build, design and verify, with design skills to pick from', () => {
  const plan = route({ task: 'add a contact form with email validation', project: project(REACT_APP) });
  assert.deepEqual(phases(plan), ['understand', 'build', 'design', 'verify']);
  assert.equal(plan.confidence, 'high');
  assert.deepEqual(picks(plan, 'design'), ['impeccable', 'frontend-design']);
  assert.deepEqual(picks(plan, 'build'), ['superpowers:test-driven-development']);
  assert.deepEqual(uses(plan, 'verify'), ['full-verify']);
});

test('a bug fix picks debugging skills, and a security review for a login', () => {
  const plan = route({ task: 'fix the login bug', project: project(REACT_APP) });
  assert.deepEqual(phases(plan), ['understand', 'build', 'verify']);
  assert.deepEqual(picks(plan, 'build'), ['/debug', 'superpowers:systematic-debugging']);
  assert.deepEqual(picks(plan, 'verify'), ['/security-review']);
  assert.deepEqual(plan.tags, ['debug', 'security']);
});

test('docs work gets no code skills', () => {
  const plan = route({ task: 'write a README for this project', project: project(REACT_APP) });
  assert.deepEqual(plan.tags, ['docs']);
  assert.deepEqual(picks(plan, 'build'), []);
  assert.match(step(plan, 'build').why, /docs: "readme"/);
});

test('a question builds nothing and verifies nothing', () => {
  const plan = route({ task: 'explain how the auth works', project: project(REACT_APP) });
  assert.deepEqual(phases(plan), ['understand']);
});

test('a task with no signal gets the usual steps, with low confidence', () => {
  const plan = route({ task: 'do the thing', project: project() });
  assert.deepEqual(phases(plan), ['understand', 'build', 'verify']);
  assert.equal(plan.confidence, 'low');
});

test('deploying waits for a yes, and verify comes before it', () => {
  const plan = route({ task: 'deploy the site', project: project(REACT_APP) });
  assert.deepEqual(phases(plan), ['understand', 'verify', 'ship']);
  assert.equal(step(plan, 'ship').risk, 'high');
  assert.equal(step(plan, 'ship').confirm, true);
  assert.equal(step(plan, 'verify').why, 'check that it works before it ships');
});

test('deleting files makes the build step wait for a yes', () => {
  const plan = route({ task: 'delete the old dist folder', project: project(REACT_APP) });
  assert.equal(step(plan, 'build').risk, 'high');
  assert.equal(step(plan, 'build').confirm, true);
  assert.equal(step(plan, 'verify').confirm, false);
});

test('strict mode lists every phase in order and says why it skips one', () => {
  const plan = route({ task: 'add a dark mode toggle to this page', mode: 'strict', project: project({ 'index.html': '<p>hi</p>' }) });
  assert.deepEqual(phases(plan), ['understand', 'plan', 'build', 'design', 'verify', 'ship']);
  assert.deepEqual(plan.steps.map((item) => item.status), ['run', 'run', 'run', 'run', 'run', 'skip']);
  assert.match(step(plan, 'ship').why, /doesn't ask to deploy/);
  assert.deepEqual(stackIds(plan), ['html']);
});

test("the project's selection is followed, and full-verify stays on", () => {
  const dir = project({ ...REACT_APP, '.claude/full.json': '{ "mode": "selected", "skills": ["impeccable"] }' });
  const plan = route({ task: 'add a contact form', project: dir });
  assert.deepEqual(plan.selection.added, [{ skill: 'full-verify', why: 'always on' }]);
  assert.deepEqual(picks(plan, 'design'), ['impeccable']);
  assert.deepEqual(picks(plan, 'build'), []);
  assert.deepEqual(uses(plan, 'verify'), ['full-verify']);
  assert.deepEqual(plan.selection.leftOut, ['frontend-design', 'superpowers:test-driven-development']);
});

test('a selected skill keeps the skills it depends on', () => {
  const dir = project({ '.claude/full.json': '{ "mode": "selected", "skills": ["full-creator"] }' });
  const plan = route({ task: 'add a skill', project: dir });
  assert.deepEqual(plan.selection.added, [
    { skill: 'full-verify', why: 'always on' },
    { skill: 'full-skill-names', why: 'needed by full-creator' },
  ]);
});

test('a broken full.json is reported, and every skill stays available', () => {
  const plan = route({ task: 'add a form', project: project({ '.claude/full.json': '{ nope' }) });
  assert.equal(plan.selection.mode, 'full');
  assert.match(plan.warnings[0], /isn't valid JSON/);
});

test("the user's own skills are offered for their phase", () => {
  const data = project({ 'my-skills.md': '| Skill | Phase | Use when | Saved in |\n|---|---|---|---|\n| my-forms | design | Any form in our app | ~/.claude/skills |\n' });
  const plan = route({ task: 'add a signup form', project: project(REACT_APP), data });
  assert.deepEqual(step(plan, 'design').yours, [{ skill: 'my-forms', why: 'Any form in our app' }]);
});

test('the same task in the same project always gets the same plan', () => {
  const dir = project(REACT_APP);
  assert.deepEqual(route({ task: 'fix the login bug', project: dir }), route({ task: 'fix the login bug', project: dir }));
});

test('reads curly apostrophes and capitals like plain text', () => {
  const plan = route({ task: 'The Login Doesn’t Work', project: project() });
  assert.deepEqual(plan.signals.map((signal) => signal.signal), ['fix', 'security']);
});

test('a skill made for the detected stack comes first, even over tagged ones', () => {
  const repo = copyRepo();
  write(repo, 'skills/full-fivem-demo/SKILL.md', `---
name: full-fivem-demo
description: Builds FiveM resources. Use when the project is a FiveM resource.
license: MIT
metadata:
  version: "0.1.0"
  phase: build
  priority: optional
  status: experimental
  depends-on: none
  applies-to: fivem
  tags: none
  risk: medium
  conflicts-with: none
  author: test
---

# Demo
`);
  const plan = route({ task: 'add a garage menu', project: project({ 'fxmanifest.lua': '' }), root: repo });
  assert.equal(picks(plan, 'build')[0], 'full-fivem-demo');
  assert.match(step(plan, 'build').pick[0].why, /made for FiveM resource/);
});

test('conflicting skills never run in the same task', () => {
  const repo = copyRepo();
  edit(repo, 'routing.json', (text) => {
    const rules = JSON.parse(text);
    rules.skills.unshift({ name: 'clashing-design', from: 'impeccable', phase: 'design', tags: ['design'], risk: 'medium', install: 'x', 'conflicts-with': ['full-verify'] });
    return JSON.stringify(rules);
  });
  const plan = route({ task: 'add a contact form', project: project(REACT_APP), root: repo });
  assert.ok(!picks(plan, 'design').includes('clashing-design'));
  assert.match(plan.warnings.join('\n'), /clashing-design conflicts with full-verify/);
});

test('a plan that builds always gets verify, even when its signal forgets it', () => {
  const repo = copyRepo();
  edit(repo, 'routing.json', (text) => {
    const rules = JSON.parse(text);
    rules.intents.push({ id: 'tweak', phases: ['build'], words: ['tweak'] });
    return JSON.stringify(rules);
  });
  const plan = route({ task: 'tweak it', project: project(), root: repo });
  assert.deepEqual(phases(plan), ['understand', 'build', 'verify']);
  assert.equal(step(plan, 'verify').why, 'always after building: done means verified');
});

test('a dependency cycle stops the router with a clear error', () => {
  const repo = copyRepo();
  edit(repo, 'skills/full-verify/SKILL.md', (text) => text.replace('depends-on: none', 'depends-on: full-auto'));
  assert.throws(() => route({ task: 'add a form', project: project(), root: repo }), (error) => error instanceof RouteError && /full-auto -> full-verify -> full-auto/.test(error.message));
});

test('the text format names the mode, the stack and every step', () => {
  const text = renderText(route({ task: 'add a contact form', project: project(REACT_APP) }));
  assert.match(text, /^Full route: adaptive, confidence high/);
  assert.match(text, /Stack: {3}Node\.js \(package\.json\), React/);
  assert.match(text, / 4\. verify {6}use full-verify \(always on\)/);
});

test('the command line prints a plan, and explains bad input', () => {
  const ok = spawnSync(process.execPath, [ROUTER, '--task', 'add a form', '--project', project(REACT_APP)], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).steps.length, 4);
  const missing = spawnSync(process.execPath, [ROUTER, '--project', '.'], { encoding: 'utf8' });
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /no task given/);
  const unknown = spawnSync(process.execPath, [ROUTER, '--task', 'x', '--colour', 'red'], { encoding: 'utf8' });
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /unknown option "--colour"/);
});
