import { mutant, tool } from './mutation.test-utils';

const { parseLines } = tool<{ parseLines(diff: string): object }>(
  'mutation-changes'
);
const { check } = tool<{
  check(options: object): { failed: boolean; text: string };
}>('mutation-gate');

const FILE = 'src/a.ts';
const SOURCE = ['first()', 'second()', 'third()', 'fourth()'].join('\n');

const report = (...mutants: object[]) => ({
  files: { [FILE]: { source: SOURCE, mutants } },
});

const source = (testsChanged: boolean) => ({
  sources: [{ file: FILE, before: FILE, testsChanged }],
  unmatched: [],
  notMutated: [],
});
const unexpected = () => {
  throw new Error('this run must not happen');
};

const options = (overrides: object) => ({
  plan: source(false),
  entries: [],
  // Line 2 is new, so lines 3 and 4 were lines 2 and 3.
  linesOf: () => parseLines('@@ -1,0 +2 @@\n+second()\n'),
  mutatePlaces: unexpected,
  mutateBase: unexpected,
  ...overrides,
});
const checked = (...mutants: object[]) =>
  check(options({ mutateFiles: () => report(...mutants) }));

describe('the verdict on the mutants of a change', () => {
  it.each(['Survived', 'NoCoverage'])(
    'given a mutant with status %s on a new line, when checking, then it fails and names it',
    (status) => {
      const { failed, text } = checked(mutant(status, 2));

      expect(failed).toBe(true);
      expect(text).toContain(
        `${status}: ${FILE}:2 BlockStatement: \`second()\` became \`{}()\``
      );
    }
  );

  it('given detected mutants on a new line, when checking, then it passes', () => {
    const { failed } = checked(mutant('Killed', 2), mutant('Timeout', 2));

    expect(failed).toBe(false);
  });

  it('given an old undetected mutant and unchanged tests, when checking, then it is listed but passes', () => {
    const { failed, text } = checked(mutant('Survived', 3));

    expect(failed).toBe(false);
    expect(text).toContain('- Survived: src/a.ts:3');
  });

  it.each(['Ignored'])(
    'given a mutant hidden by a comment, when checking, then it fails on any line (%s)',
    (status) => {
      const { failed, text } = checked(
        mutant(status, 3, { statusReason: 'Not needed', static: false })
      );

      expect(failed).toBe(true);
      expect(text).toContain('hides these mutants');
    }
  );

  it('given a mutant with an error on a new line, when checking, then it fails and shows the reason', () => {
    const { failed, text } = checked(
      mutant('RuntimeError', 2, { statusReason: 'crash' })
    );

    expect(failed).toBe(true);
    expect(text).toContain('- RuntimeError: src/a.ts:2 BlockStatement (crash)');
  });

  it('given a mutant that spans lines, when checking, then the whole lines are shown before and after', () => {
    const location = {
      start: { line: 1, column: 6 },
      end: { line: 2, column: 9 },
    };

    const { text } = checked(mutant('Survived', 1, { location }));

    expect(text).toContain('`first() second()` became `first{}`');
  });
});

describe('the comparison with the merge base', () => {
  const changedTests = (files: object, base: object) =>
    check(
      options({
        plan: source(true),
        mutateFiles: () => files,
        mutateBase: () => base,
      })
    );

  it('given changed tests and a mutant the merge base misses too, when checking, then it passes', () => {
    const { failed } = changedTests(
      report(mutant('NoCoverage', 3)),
      report(mutant('Survived', 2))
    );

    expect(failed).toBe(false);
  });

  it('given changed tests and a mutant the merge base detects, when checking, then it fails', () => {
    const { failed, text } = changedTests(
      report(mutant('Survived', 3), mutant('Survived', 4)),
      report(mutant('Killed', 2), mutant('Survived', 3))
    );

    expect(failed).toBe(true);
    expect(text).toMatch(
      /noticed these mutants before.*\n\n- Survived: src\/a\.ts:3 .*\n\n/
    );
  });

  it('given changed tests that detect everything, when checking, then the merge base is not mutated', () => {
    const { failed } = check(
      options({
        plan: source(true),
        mutateFiles: () => report(mutant('Killed', 3)),
      })
    );

    expect(failed).toBe(false);
  });
});

describe('accepted mutants and unchecked files', () => {
  const accepted = {
    file: FILE,
    mutator: 'BlockStatement',
    original: 'second()',
    mutated: '{}()',
    reason: 'x',
  };

  it('given an accepted mutant and outdated entries, when checking, then it passes and reports them', () => {
    const entries = [
      accepted,
      { ...accepted, original: 'removed()' },
      { ...accepted, file: 'src/deleted.ts' },
    ];

    const { failed, text } = check(
      options({ entries, mutateFiles: () => report(mutant('Survived', 2)) })
    );

    expect(failed).toBe(false);
    expect(text).toMatch(
      /match no undetected mutant.*\n\n- src\/a\.ts BlockStatement: `removed\(\)` became/
    );
    expect(text).toContain('- src/deleted.ts BlockStatement');
  });

  it('given nothing to mutate, when checking, then it passes without a run and names what is unchecked', () => {
    const plan = {
      sources: [],
      unmatched: ['src/b.test.ts'],
      notMutated: ['src/b.css'],
    };

    const { failed, text } = check(options({ plan, mutateFiles: unexpected }));

    expect(failed).toBe(false);
    expect(text).toMatch(/not checked:\n\n- src\/b\.test\.ts/);
    expect(text).toMatch(/cannot judge:\n\n- src\/b\.css/);
  });

  it('given a changed file with a name of Stryker, when checking, then it fails without a source to mutate too', () => {
    const plan = {
      sources: [],
      unmatched: [],
      notMutated: [],
      aware: ['src/b.test.ts'],
    };

    const { failed, text } = check(options({ plan }));

    expect(failed).toBe(true);
    expect(text).toMatch(/names of Stryker.*\n\n- src\/b\.test\.ts/);
  });
});

describe('sources whose line numbers cannot be trusted', () => {
  const checkedSource = (content: string) =>
    check(
      options({
        mutateFiles: () => ({
          files: {
            [FILE]: { source: content, mutants: [mutant('Killed', 1)] },
          },
        }),
      })
    );

  it.each(['\u2028', '\u2029', '\r'])(
    'given a line break that git does not count (%j), when checking, then it is refused',
    (lineBreak) => {
      expect(() => checkedSource(`first()${lineBreak}second()`)).toThrow(
        'a.ts contains a line break'
      );
    }
  );

  it('given Windows line breaks, when checking, then the source is accepted', () => {
    expect(checkedSource('first()\r\nsecond()').failed).toBe(false);
  });
});

describe('static mutants', () => {
  const STATIC = { static: true, coveredBy: [] };

  function checkRuns(
    testsChanged: boolean,
    runs: { files: object; places?: object; base?: object }
  ) {
    const places: Record<string, string[]> = {};
    const run = (name: 'files' | 'places' | 'base') => (list: string[]) => {
      places[name] = list;
      return runs[name] ?? unexpected();
    };
    const result = check(
      options({
        plan: source(testsChanged),
        mutateFiles: run('files'),
        mutatePlaces: run('places'),
        mutateBase: run('base'),
      })
    );
    return { ...result, places };
  }

  it('given a static mutant on a new line that no test notices, when checking, then it fails', () => {
    const { failed, places } = checkRuns(false, {
      files: report(mutant('Ignored', 2, STATIC)),
      places: report(mutant('Survived', 2, STATIC)),
    });

    expect(failed).toBe(true);
    expect(places['places']).toEqual([`${FILE}:2:0-2:6`]);
  });

  it('given a static mutant on a new line that a test notices, when checking, then it passes', () => {
    const { failed, text } = checkRuns(false, {
      files: report(mutant('Ignored', 2, STATIC), mutant('Killed', 3)),
      places: report(mutant('Killed', 2, STATIC)),
    });

    expect(failed).toBe(false);
    expect(text).toContain('2 of 2 mutants detected');
  });

  it('given a static mutant on an old line and unchanged tests, when checking, then it is only counted', () => {
    const { failed, text } = checkRuns(false, {
      files: report(mutant('Ignored', 3, STATIC)),
    });

    expect(failed).toBe(false);
    expect(text).toContain('unchanged lines ignored: 1');
  });

  it('given changed tests that no longer notice a static mutant, when checking, then it fails', () => {
    const { failed, places } = checkRuns(true, {
      files: report(mutant('Ignored', 3, STATIC)),
      places: report(mutant('Survived', 3, STATIC)),
      base: report(mutant('Killed', 2)),
    });

    expect(failed).toBe(true);
    expect(places['base']).toEqual([`${FILE}:2:0-2:6`]);
  });

  it('given a mutant that only the result of the setup shows, when checking, then all tests judge it', () => {
    const alsoCovered = { static: true, coveredBy: ['1'] };

    const { failed } = checkRuns(false, {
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

    expect(() => checkRuns(false, runs)).toThrow(
      'did not judge the static mutant at src/a.ts:2:0-2:6'
    );
  });
});
