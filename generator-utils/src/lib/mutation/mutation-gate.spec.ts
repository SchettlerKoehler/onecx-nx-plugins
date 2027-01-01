import {
  CHANGED_TESTS,
  check,
  checked,
  FILE,
  mutant,
  options,
  report,
  unexpected,
} from './mutation.test-utils';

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
        plan: CHANGED_TESTS,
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
        plan: CHANGED_TESTS,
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
