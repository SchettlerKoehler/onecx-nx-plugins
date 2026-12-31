// Runs Stryker the way the pull request check does, on the working directory or on another commit.
const { execFileSync, spawnSync } = require('node:child_process');
const {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { git } = require('./mutation-changes.cjs');

const REPORTS = 'reports/mutation';
const FIRST_REPORTS = `${REPORTS}-first-run`;
const REPORT = `${REPORTS}/mutation.json`;
const STRYKER = 'node_modules/@stryker-mutator/core/bin/stryker.js';

const isCovered = ({ coveredBy = [] }) => coveredBy.length > 0;

/** The report of a run on the files and the covered source. Throws if it is about others or has no coverage data. */
function readReport(directory, mutated, covered) {
  const report = JSON.parse(readFileSync(join(directory, REPORT), 'utf8'));
  if (String(report.config?.mutate) !== String(mutated)) {
    throw new Error(
      `the Stryker report is about ${report.config?.mutate}, expected ${mutated}`
    );
  }
  if (!report.files[covered]?.mutants.some(isCovered)) {
    throw new Error(
      `no test covers ${covered}, set COVERED_SOURCE in tools/mutation-scope.cjs to a tested source`
    );
  }
  return report;
}

function runStryker(directory, command, targets) {
  const options = { cwd: directory, stdio: 'inherit' };
  const { status, signal } = spawnSync(process.execPath, command, options);
  if (status !== 0) {
    const end = signal ? `signal ${signal}` : `exit code ${status}`;
    throw new Error(
      `Stryker failed for ${targets} (${end}), see its output above`
    );
  }
}

function run({ directory, covered }, targets, options = []) {
  rmSync(join(directory, REPORT), { force: true });
  const mutated = [...new Set([...targets, covered])];
  // The configuration is named, so that no other Stryker configuration file takes precedence.
  const command = [
    STRYKER,
    'run',
    'stryker.config.mjs',
    '--mutate',
    mutated.join(','),
    ...options,
  ];
  runStryker(directory, command, targets);
  return onlyTargets(readReport(directory, mutated, covered), targets);
}

function onlyTargets(report, targets) {
  const files = targets.map((target) => target.split(':')[0]);
  const wanted = Object.entries(report.files).filter(([file]) =>
    files.includes(file)
  );
  return { ...report, files: Object.fromEntries(wanted) };
}

// Stryker and specs that load styles need a real `node_modules` directory: Stryker does not follow a linked one.
function linkDependencies(directory) {
  const target = join(directory, 'node_modules');
  mkdirSync(target);
  for (const name of readdirSync('node_modules')) {
    symlinkSync(resolve('node_modules', name), join(target, name));
  }
}

// The installed dependencies fit another commit only if it has the same lock file.
function installAt(commit, directory) {
  if (
    git('diff', '--name-only', commit, 'HEAD', '--', 'package-lock.json') === ''
  ) {
    linkDependencies(directory);
    return;
  }
  execFileSync('npm', ['ci', '--ignore-scripts'], {
    cwd: directory,
    env: process.env,
    stdio: 'inherit',
  });
}

// Runs Stryker on places in a temporary worktree of the commit, static mutants included.
function mutateCommit({ commit, covered }, places) {
  const parent = mkdtempSync(join(tmpdir(), 'mutation-base-'));
  const directory = join(parent, 'checkout');
  try {
    git('worktree', 'add', '--detach', directory, commit);
    installAt(commit, directory);
    return run({ directory, covered }, places);
  } finally {
    rmSync(parent, { recursive: true, force: true });
    git('worktree', 'prune');
  }
}

/**
 * The runs of the pull request check. `covered` is a small tested source, always mutated too: if no test loads any
 * mutated source, Stryker has no coverage data, so it writes no report or counts slow runs of all tests as detected.
 * With that source, the mutants without a test are reported as `NoCoverage`.
 */
function strykerRuns(covered) {
  /**
   * Runs Stryker on the files in the directory. It ignores the static mutants: those in code that no test runs
   * between its `beforeEach` and `afterEach`. Each of them needs all tests that load the file.
   */
  function mutateFiles(directory, files) {
    rmSync(join(directory, FIRST_REPORTS), { recursive: true, force: true });
    return run({ directory, covered }, files, ['--ignoreStatic']);
  }

  /** Runs Stryker on places in the directory, static mutants included. Keeps the report of the run before. */
  function mutatePlaces(directory, places) {
    cpSync(join(directory, REPORTS), join(directory, FIRST_REPORTS), {
      recursive: true,
      force: true,
    });
    return run({ directory, covered }, places);
  }

  const mutatePlacesAt = (commit, places) =>
    mutateCommit({ commit, covered }, places);

  return { mutateFiles, mutatePlaces, mutatePlacesAt };
}

module.exports = { strykerRuns };
