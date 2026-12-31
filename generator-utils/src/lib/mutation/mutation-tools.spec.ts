import { mutant, tool } from './mutation.test-utils';

const { applyAccepted, parseAccepted } = tool<{
  applyAccepted(undetected: object[], entries: object[]): object;
  parseAccepted(json: string): object[];
}>('mutation-accepted');
const { mutationSummary } = tool<{
  mutationSummary(report: object): string;
}>('mutation-summary');

describe('the list of accepted mutants', () => {
  const entry = {
    file: 'src/a.ts',
    mutator: 'BooleanLiteral',
    original: 'const quiet = true',
    mutated: 'const quiet = false',
    reason: 'only changes a log level',
  };
  const accepted = {
    file: entry.file,
    mutatorName: entry.mutator,
    original: entry.original,
    mutated: entry.mutated,
  };

  it('given an entry without a reason, when parsing, then it is refused', () => {
    const json = JSON.stringify([{ ...entry, reason: ' ' }]);

    expect(() => parseAccepted(json)).toThrow('reason missing');
  });

  it('given complete entries, when parsing, then they are returned', () => {
    expect(parseAccepted(JSON.stringify([entry]))).toEqual([entry]);
  });

  it('given an entry for a mutant, when applying, then the mutant is accepted', () => {
    expect(applyAccepted([accepted], [entry])).toEqual({
      accepted: [accepted],
      open: [],
      unused: [],
    });
  });

  it('given another mutation or source text, when applying, then the mutant stays open', () => {
    const others = [
      { ...accepted, mutated: 'const quiet = !true' },
      { ...accepted, original: 'const loud = true' },
    ];

    expect(applyAccepted(others, [entry])).toEqual({
      accepted: [],
      open: others,
      unused: [entry],
    });
  });

  it('given two equal mutants and one entry, when applying, then both stay open', () => {
    const equal = [accepted, { ...accepted }];

    expect(applyAccepted(equal, [entry])).toEqual({
      accepted: [],
      open: equal,
      unused: [],
    });
  });

  it('given two equal mutants and three entries, when applying, then one entry is unused', () => {
    const equal = [accepted, { ...accepted }];

    expect(applyAccepted(equal, [entry, entry, entry])).toEqual({
      accepted: equal,
      open: [],
      unused: [entry],
    });
  });
});

describe('the summary of a report', () => {
  const report = (...mutants: object[]) => ({
    files: { 'src/a.ts': { mutants } },
  });

  it('given detected and undetected mutants, when summarised, then the score and the survivors are shown', () => {
    const summary = mutationSummary(
      report(mutant('Killed', 1), mutant('Survived', 2), mutant('Ignored', 3))
    );

    expect(summary).toContain('Score: **50.0 %** (1 of 2 mutants detected)');
    expect(summary).toMatch(/- Survived: src\/a\.ts:2 BlockStatement\n$/);
  });

  it('given a timed out and an uncovered mutant, when summarised, then only the uncovered one is undetected', () => {
    const summary = mutationSummary(
      report(mutant('Timeout', 1), mutant('NoCoverage', 2))
    );

    expect(summary).toContain('(1 of 2 mutants detected)');
    expect(summary).toMatch(/- NoCoverage: src\/a\.ts:2 BlockStatement\n$/);
  });

  it('given no valid mutant, when summarised, then that is said', () => {
    expect(mutationSummary(report())).toBe(
      '## Mutation testing\n\nNo mutants to test.\n'
    );
  });

  it('given only ignored static mutants, when summarised, then their number is shown', () => {
    const ignored = mutant('Ignored', 1, { static: true, coveredBy: [] });

    expect(mutationSummary(report(ignored))).toContain(
      'Static mutants on unchanged lines ignored: 1.'
    );
  });

  it('given ignored static and detected mutants, when summarised, then the number is shown with the score', () => {
    const ignored = mutant('Ignored', 1, { static: true, coveredBy: [] });

    expect(mutationSummary(report(ignored, mutant('Killed', 2)))).toContain(
      'Static mutants on unchanged lines ignored: 1.'
    );
  });

  it('given a mutant that crashed the tests, when summarised, then it is undetected and its reason is shown', () => {
    const crashed = mutant('RuntimeError', 1, {
      statusReason: 'worker\n  exited',
    });

    expect(mutationSummary(report(crashed))).toMatch(
      /- RuntimeError: src\/a\.ts:1 BlockStatement \(worker exited\)\n$/
    );
  });
});
