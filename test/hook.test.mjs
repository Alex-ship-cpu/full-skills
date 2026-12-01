import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.mjs';

const hooks = JSON.parse(readFileSync(join(ROOT, 'hooks', 'hooks.json'), 'utf8'));
const core = readFileSync(join(ROOT, 'hooks', 'core.md'), 'utf8').replace(/\r\n/g, '\n');

test('hooks.json has one session-start hook, inside the "hooks" wrapper Claude Code expects', () => {
  assert.deepEqual(Object.keys(hooks), ['hooks']);
  assert.deepEqual(Object.keys(hooks.hooks), ['SessionStart']);
  const [entry] = hooks.hooks.SessionStart;
  assert.equal(hooks.hooks.SessionStart.length, 1);
  assert.equal(entry.hooks.length, 1);
  assert.equal(entry.hooks[0].type, 'command');
  assert.match(entry.hooks[0].command, /\$\{CLAUDE_PLUGIN_ROOT\}/);
});

test('the session-start command prints the core principles, word for word', (t) => {
  // Claude Code replaces ${CLAUDE_PLUGIN_ROOT} with the plugin's folder, then runs the command in a shell.
  const command = hooks.hooks.SessionStart[0].hooks[0].command.replaceAll('${CLAUDE_PLUGIN_ROOT}', ROOT.replace(/\\/g, '/'));
  const run = spawnSync('bash', ['-c', command], { encoding: 'utf8' });
  if (run.error) {
    t.skip(`bash isn't available here (${run.error.code}); Claude Code runs hooks with it, and on Windows it comes with Git for Windows`);
    return;
  }
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout.replace(/\r\n/g, '\n'), core);
});

test('the core principles stay short, because they load into every session', () => {
  const words = core.split(/\s+/).filter(Boolean).length;
  assert.ok(words < 320, `core.md has ${words} words; keep it under 320`);
});
