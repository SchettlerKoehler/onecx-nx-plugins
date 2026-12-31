import { chmodSync, readFileSync, rmSync } from 'fs';
import { join } from 'path';
import {
  commit,
  FAKE_STRYKER,
  git,
  mutant,
  STRYKER_PATH,
  temporaryDirectory,
  tool,
  write,
} from './mutation.test-utils';

const SOURCE = ['first()', 'second()', 'third()'].join('\n');
const ANCHOR = 'src/mutation-anchor.ts';
const PAGE = 'src/page.ts';

const mutants = (...page: object[]) =>
  JSON.stringify({
    [ANCHOR]: {
      source: '',
      mutants: [{ ...mutant('Killed', 1), coveredBy: ['1'] }],
    },
    [PAGE]: { source: SOURCE, mutants: page },
  });

/** Runs `tools/mutation.cjs` in the current directory, with the given words. */
function mutation(...words: string[]) {
  const output: string[] = [];
  const collect = (text: unknown) => output.push(String(text)) > 0;
  const stdout = jest
    .spyOn(process.stdout, 'write')
    .mockImplementation(collect);
  const stderr = jest
    .spyOn(process.stderr, 'write')
    .mockImplementation(collect);
  const argv = process.argv;
  const exitCode = process.exitCode;
  process.argv = ['node', 'tools/mutation.cjs', ...words];
  try {
    jest.isolateModules(() => {
      tool('mutation');
    });
    return { code: process.exitCode, output: output.join('') };
  } finally {
    process.argv = argv;
    process.exitCode = exitCode;
    stdout.mockRestore();
    stderr.mockRestore();
  }
}

describe('tools/mutation.cjs', () => {
  let repository: ReturnType<typeof temporaryDirectory>;

  const scope = readFileSync(
    join(__dirname, 'files/react/tools/mutation-scope.cjs'),
    'utf8'
  );

  beforeEach(() => {
    repository = temporaryDirectory();
    git('init', '-q', '-b', 'main');
    write({
      '.gitignore': 'node_modules\nreports\n',
      'tools/mutation-scope.cjs': scope,
      'tools/mutation-accepted.json': '[]',
      [STRYKER_PATH]: FAKE_STRYKER,
      'mutants.json': mutants(mutant('Killed', 2)),
      [ANCHOR]: '',
      [PAGE]: SOURCE,
      'src/page.test.ts': 'weak',
      'package-lock.json': '{}',
    });
    commit('base');
    git('checkout', '-q', '-b', 'topic');
  });

  afterEach(() => repository.remove());

  it('given a change no test notices, when the gate runs, then it fails and writes the summary', () => {
    write({
      [PAGE]: SOURCE.replace('second()', 'changed()'),
      'mutants.json': mutants(mutant('Survived', 2)),
    });
    commit('change');
    process.env['GITHUB_STEP_SUMMARY'] = 'summary.md';

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(1);
    expect(output).toContain('## Mutation check: failed');
    expect(readFileSync('summary.md', 'utf8')).toBe(output);
  });

  it('given a change its tests notice, when the gate runs, then it passes', () => {
    write({ [PAGE]: SOURCE.replace('second()', 'changed()') });
    commit('change');

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(0);
    expect(output).toContain('## Mutation check: passed');
  });

  it('given a static mutant on a changed line, when the gate runs, then a second run judges it', () => {
    write({
      [PAGE]: SOURCE.replace('second()', 'changed()'),
      'mutants.json': mutants(
        mutant('Ignored', 2, { static: true, coveredBy: [] })
      ),
    });
    commit('change');

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(1);
    expect(output).toContain('- Survived: src/page.ts:2');
  });

  it('given a test that notices less than in the merge base, when the gate runs, then it fails', () => {
    write({
      'src/page.test.ts': 'weaker',
      'mutants.json': mutants(mutant('Survived', 3)),
    });
    commit('weaker test');
    git('checkout', '-q', 'main');
    write({ 'mutants.json': mutants(mutant('Killed', 3)) });
    commit('base with a strong test');
    git('checkout', '-q', 'topic');
    git('rebase', '-q', '-X', 'theirs', 'main');

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(1);
    expect(output).toContain('before this pull request changed the tests');
  });

  it('given other dependencies in the merge base, when it is mutated, then they are installed for it', () => {
    write({
      'npm-stub/npm': `#!/bin/sh\nmkdir -p node_modules/@stryker-mutator/core/bin\ncp fake-stryker.js ${STRYKER_PATH}\n`,
    });
    chmodSync('npm-stub/npm', 0o755);
    git('checkout', '-q', 'main');
    write({
      'fake-stryker.js': FAKE_STRYKER,
      'mutants.json': mutants(mutant('Killed', 3)),
    });
    commit('base with other dependencies');
    git('checkout', '-q', 'topic');
    git('merge', '-q', '--no-edit', 'main');
    write({
      'src/page.test.ts': 'weaker',
      'package-lock.json': '{ "changed": true }',
      'mutants.json': mutants(mutant('Survived', 3)),
    });
    commit('weaker test and new dependencies');
    process.env['PATH'] = `${join(repository.directory, 'npm-stub')}:${
      process.env['PATH']
    }`;

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(1);
    expect(output).toContain('before this pull request changed the tests');
  });

  it('given a base that does not exist, when the gate runs, then it fails and says why', () => {
    const { code, output } = mutation('gate', 'missing');

    expect(code).toBe(1);
    expect(output).toContain('It could not run:');
  });

  it('given no scope, when the gate runs, then it fails and says why', () => {
    rmSync('tools/mutation-scope.cjs');

    const { code, output } = mutation('gate', 'main');

    expect(code).toBe(1);
    expect(output).toContain('It could not run:');
  });

  it('given changed sources, when they are listed, then they are comma separated', () => {
    write({ [PAGE]: 'changed()', 'src/other.ts': 'other()' });
    commit('change');

    const { code, output } = mutation('files', 'main');

    expect(code).toBe(0);
    expect(output).toBe('src/other.ts,src/page.ts');
  });

  it('given no base, when the files are listed, then origin/main is compared', () => {
    git('update-ref', 'refs/remotes/origin/main', 'main');
    write({ [PAGE]: 'changed()' });
    commit('change');

    const { output } = mutation('files');

    expect(output).toBe(PAGE);
  });

  it('given a report, when it is summarised, then the score is shown', () => {
    write({
      'reports/mutation/mutation.json': JSON.stringify({
        files: { [PAGE]: { mutants: [mutant('Killed', 1)] } },
      }),
    });

    const { code, output } = mutation('summary');

    expect(code).toBe(0);
    expect(output).toContain('(1 of 1 mutants detected)');
  });

  it.each([[[]], [['unknown']], [['toString']]])(
    'given the words %j, when called, then it shows how to call it',
    (words) => {
      const { code, output } = mutation(...words);

      expect(code).toBe(2);
      expect(output).toContain('Usage: node tools/mutation.cjs');
    }
  );
});
