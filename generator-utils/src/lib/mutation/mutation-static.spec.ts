import {
  CHANGED_TESTS,
  check,
  FILE,
  mutant,
  options,
  report,
  UNCHANGED_TESTS,
  unexpected,
} from './mutation.test-utils';

describe('static mutants', () => {
  const STATIC = { static: true, coveredBy: [] };

  function checkRuns(
    plan: object,
    runs: { files: object; places?: object; base?: object }
  ) {
    const places: Record<string, string[]> = {};
    const run = (name: 'files' | 'places' | 'base') => (list: string[]) => {
      places[name] = list;
      return runs[name] ?? unexpected();
    };
    const result = check(
      options({
        plan,
        mutateFiles: run('files'),
        mutatePlaces: run('places'),
        mutateBase: run('base'),
      })
    );
    return { ...result, places };
  }

  it('given a static mutant on a new line that no test notices, when checking, then it fails', () => {
    const { failed, places } = checkRuns(UNCHANGED_TESTS, {
      files: report(mutant('Ignored', 2, STATIC)),
      places: report(mutant('Survived', 2, STATIC)),
    });

    expect(failed).toBe(true);
    expect(places['places']).toEqual([`${FILE}:2:0-2:6`]);
  });

  it('given a static mutant on a new line that a test notices, when checking, then it passes', () => {
    const { failed, text } = checkRuns(UNCHANGED_TESTS, {
      files: report(mutant('Ignored', 2, STATIC), mutant('Killed', 3)),
      places: report(mutant('Killed', 2, STATIC)),
    });

    expect(failed).toBe(false);
    expect(text).toContain('2 of 2 mutants detected');
  });

  it('given a static mutant on an old line and unchanged tests, when checking, then it is only counted', () => {
    const { failed, text } = checkRuns(UNCHANGED_TESTS, {
      files: report(mutant('Ignored', 3, STATIC)),
    });

    expect(failed).toBe(false);
    expect(text).toContain('unchanged lines ignored: 1');
  });

  it('given changed tests that no longer notice a static mutant, when checking, then it fails', () => {
    const { failed, places } = checkRuns(CHANGED_TESTS, {
      files: report(mutant('Ignored', 3, STATIC)),
      places: report(mutant('Survived', 3, STATIC)),
      base: report(mutant('Killed', 2)),
    });

    expect(failed).toBe(true);
    expect(places['base']).toEqual([`${FILE}:2:0-2:6`]);
  });

  it('given a mutant that only the result of the setup shows, when checking, then all tests judge it', () => {
    const alsoCovered = { static: true, coveredBy: ['1'] };

    const { failed } = checkRuns(UNCHANGED_TESTS, {
      files: report(mutant('Survived', 2, alsoCovered)),
      places: report(mutant('Killed', 2, alsoCovered)),
    });

    expect(failed).toBe(false);
  });

  it('given a second run without the static mutant, when checking, then it refuses to judge', () => {
    const runs = {
      files: report(mutant('Ignored', 2, STATIC)),
      places: report(),
    };

    expect(() => checkRuns(UNCHANGED_TESTS, runs)).toThrow(
      'did not judge the static mutant at src/a.ts:2:0-2:6'
    );
  });
});
