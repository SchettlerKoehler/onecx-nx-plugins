import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';

const TOOLS = './files/common/tools';

/** Loads a tool the way the application does: as a CommonJS module. */
export const tool = <T>(name: string): T =>
  jest.requireActual<T>(`${TOOLS}/${name}.cjs`);

/** The scope that the application of a framework gets. */
export const scopeOf = (framework: 'angular' | 'react') =>
  jest.requireActual(`./files/${framework}/tools/mutation-scope.cjs`);

/**
 * Makes a temporary directory the current one, without the `GIT_*` variables of
 * a surrounding git hook and the `GITHUB_*` variables of a surrounding CI job.
 * Returns it and the function that undoes all of it.
 */
export function temporaryDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'mutation-'));
  const former = process.cwd();
  const environment = process.env;
  process.env = Object.fromEntries(
    Object.entries(environment).filter(([name]) => !/^(GIT|GITHUB)_/.test(name))
  );
  process.chdir(directory);
  return {
    directory,
    remove() {
      process.chdir(former);
      process.env = environment;
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

/** Writes files below the current directory. */
export function write(files: Record<string, string>): void {
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

export const git = (...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args],
    { encoding: 'utf8', env: process.env }
  ).trim();

export function commit(message: string): void {
  git('add', '-A');
  git('commit', '-q', '--no-gpg-sign', '-m', message);
}

/**
 * A stand-in for Stryker. It reports the mutants that `mutants.json` of its
 * directory lists for each mutated file, so a commit decides what they become.
 * Like Stryker, only a run without `--ignoreStatic` judges a static mutant: it
 * then survives.
 */
export const FAKE_STRYKER = `
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const mutate = process.argv[process.argv.indexOf('--mutate') + 1].split(',')
const known = JSON.parse(readFileSync('mutants.json', 'utf8'))
const files = mutate.map((target) => target.split(':')[0])
const judged = (mutant) =>
  mutant.static && !process.argv.includes('--ignoreStatic') ? { ...mutant, status: 'Survived' } : mutant
const of = (file) => known[file] ?? { source: '', mutants: [] }
const report = {
  config: { mutate },
  files: Object.fromEntries(
    files.map((file) => [file, { ...of(file), mutants: of(file).mutants.map(judged) }])
  ),
}
mkdirSync('reports/mutation', { recursive: true })
writeFileSync('reports/mutation/mutation.json', JSON.stringify(report))
`;

export const STRYKER_PATH = 'node_modules/@stryker-mutator/core/bin/stryker.js';

export const mutant = (status: string, line: number, extra: object = {}) => ({
  status,
  mutatorName: 'BlockStatement',
  replacement: '{}',
  location: { start: { line, column: 1 }, end: { line, column: 7 } },
  ...extra,
});

const { parseLines } = tool<{ parseLines(diff: string): object }>(
  'mutation-changes'
);
export const { check } = tool<{
  check(options: object): { failed: boolean; text: string };
}>('mutation-gate');

export const FILE = 'src/a.ts';
export const SOURCE = ['first()', 'second()', 'third()', 'fourth()'].join('\n');

export const report = (...mutants: object[]) => ({
  files: { [FILE]: { source: SOURCE, mutants } },
});

export const UNCHANGED_TESTS = {
  sources: [{ file: FILE, before: FILE, testsChanged: false }],
  unmatched: [],
  notMutated: [],
};
export const CHANGED_TESTS = {
  ...UNCHANGED_TESTS,
  sources: [{ file: FILE, before: FILE, testsChanged: true }],
};
export const unexpected = () => {
  throw new Error('this run must not happen');
};

export const options = (overrides: object) => ({
  plan: UNCHANGED_TESTS,
  entries: [],
  // Line 2 is new, so lines 3 and 4 were lines 2 and 3.
  linesOf: () => parseLines('@@ -1,0 +2 @@\n+second()\n'),
  mutatePlaces: unexpected,
  mutateBase: unexpected,
  ...overrides,
});
export const checked = (...mutants: object[]) =>
  check(options({ mutateFiles: () => report(...mutants) }));
