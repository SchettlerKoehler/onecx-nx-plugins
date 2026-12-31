import { existsSync } from 'fs';
import {
  FAKE_STRYKER,
  STRYKER_PATH,
  temporaryDirectory,
  tool,
  write,
} from './mutation.test-utils';

interface Report {
  files: Record<string, unknown>;
}
const { strykerRuns } = tool<{
  strykerRuns(covered: string): {
    mutateFiles(directory: string, files: string[]): Report;
    mutatePlaces(directory: string, places: string[]): Report;
  };
}>('mutation-run');

const COVERED = 'src/anchor.ts';
const covered = { mutants: [{ status: 'Killed', coveredBy: ['1'] }] };
const { mutateFiles, mutatePlaces } = strykerRuns(COVERED);

const report = (...files: string[]) => ({
  config: { mutate: [...files, COVERED] },
  files: {
    ...Object.fromEntries(files.map((file) => [file, { mutants: [] }])),
    [COVERED]: covered,
  },
});
const writes = (content: object) =>
  `require('node:fs').writeFileSync('reports/mutation/mutation.json', '${JSON.stringify(
    content
  )}')`;

describe('running Stryker', () => {
  let project: ReturnType<typeof temporaryDirectory>;

  /** A project with a stand-in for Stryker that runs the given code. */
  function stryker(code: string, files: Record<string, string> = {}) {
    write({
      [STRYKER_PATH]: code,
      'reports/mutation/.keep': '',
      ...files,
    });
  }

  beforeEach(() => {
    project = temporaryDirectory();
  });

  afterEach(() => project.remove());

  it('given a report about the files, when running, then it is returned without the added source', () => {
    stryker(writes(report('a.ts', 'b.ts')));

    const result = mutateFiles('.', ['a.ts', 'b.ts']);

    expect(Object.keys(result.files)).toEqual(['a.ts', 'b.ts']);
  });

  it('given the added source itself, when running, then its mutants are kept', () => {
    stryker(writes(report()));

    const result = mutateFiles('.', [COVERED]);

    expect(result.files).toEqual({ [COVERED]: covered });
  });

  it('given a crash after the report, when running, then it fails', () => {
    stryker(`${writes(report('a.ts'))}; process.exit(1)`);

    expect(() => mutateFiles('.', ['a.ts'])).toThrow(
      'Stryker failed for a.ts (exit code 1)'
    );
  });

  it('given a killed run, when running, then the error names the signal', () => {
    stryker("process.kill(process.pid, 'SIGKILL')");

    expect(() => mutateFiles('.', ['a.ts'])).toThrow('(signal SIGKILL)');
  });

  it('given only the report of an earlier run, when running, then it fails', () => {
    stryker('', {
      'reports/mutation/mutation.json': JSON.stringify(report('a.ts')),
    });

    expect(() => mutateFiles('.', ['a.ts'])).toThrow('ENOENT');
  });

  it('given a report about other files, when running, then it fails', () => {
    stryker(writes(report('b.ts')));

    expect(() => mutateFiles('.', ['a.ts'])).toThrow('is about b.ts');
  });

  it('given a report without coverage data, when running, then it fails', () => {
    const uncovered = { mutants: [{ status: 'Timeout' }] };
    stryker(writes({ ...report('a.ts'), files: { [COVERED]: uncovered } }));

    expect(() => mutateFiles('.', ['a.ts'])).toThrow('no test covers');
  });

  it('given places in a file, when running, then the report is about the file and the report before is kept', () => {
    const places = ['a.ts:1:0-1:5', 'a.ts:2:0-2:5'];
    const content = {
      config: { mutate: [...places, COVERED] },
      files: report('a.ts').files,
    };
    stryker(writes(content), { 'reports/mutation/mutation.html': '' });

    const result = mutatePlaces('.', places);

    expect(Object.keys(result.files)).toEqual(['a.ts']);
    expect(existsSync('reports/mutation-first-run/mutation.html')).toBe(true);
  });

  it('given a run on files, when running, then static mutants are ignored', () => {
    stryker(
      `if (process.argv.includes('--ignoreStatic')) process.exit(1); ${writes(
        report('a.ts')
      )}`
    );

    expect(() => mutateFiles('.', ['a.ts'])).toThrow('Stryker failed');
  });

  it('given the fake of the check, when it runs, then it reports the mutated files', () => {
    stryker(FAKE_STRYKER, {
      'mutants.json': JSON.stringify({ [COVERED]: covered }),
    });

    const result = mutateFiles('.', ['a.ts']);

    expect(Object.keys(result.files)).toEqual(['a.ts']);
  });
});
