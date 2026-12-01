// Helpers for the tests: throwaway copies of the repo and small sample projects.

import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const temporary = [];
process.on('exit', () => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

const tempDir = (prefix) => {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temporary.push(dir);
  return dir;
};

/** A copy of the repo to break on purpose, without .git, node_modules or eval results. */
export function copyRepo() {
  const dir = tempDir('full-repo-');
  cpSync(ROOT, dir, {
    recursive: true,
    filter: (source) => {
      const parts = relative(ROOT, source).split(sep);
      return !parts.includes('.git') && !parts.includes('node_modules') && !(parts[0] === 'evals' && parts[1] === 'results');
    },
  });
  return dir;
}

/** A sample project folder with the given files: { 'path/in/project': 'content' }. */
export function project(files = {}) {
  const dir = tempDir('full-project-');
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

/** Rewrites a file in place; `change` gets the old text and returns the new one. */
export function edit(dir, path, change) {
  const file = join(dir, path);
  const before = readFileSync(file, 'utf8');
  const after = change(before);
  if (after === before) throw new Error(`edit of ${path} changed nothing`);
  writeFileSync(file, after);
}

export function write(dir, path, content) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), content);
}
