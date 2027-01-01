import { renameSync } from 'fs';
import {
  commit,
  git,
  temporaryDirectory,
  tool,
  write,
} from './mutation.test-utils';

interface Lines {
  touches(start: number, end: number): boolean;
  before(line: number): number;
}
const { mergeBase, parseChanges, parseLines, readChanges, readLines } = tool<{
  mergeBase(base: string): string;
  parseChanges(output: string): object[];
  parseLines(diff: string): Lines;
  readChanges(from: string): object[];
  readLines(from: string, source: { before: string; file: string }): Lines;
}>('mutation-changes');

describe('reading the changes of a branch', () => {
  it('given added, modified, deleted and renamed files, when parsing, then each has its paths', () => {
    const output = [
      'A',
      'new.ts',
      'M',
      'same.ts',
      'D',
      'gone.ts',
      'R087',
      'old.ts',
      'moved.ts',
      '',
    ].join('\0');

    expect(parseChanges(output)).toEqual([
      { before: undefined, after: 'new.ts' },
      { before: 'same.ts', after: 'same.ts' },
      { before: 'gone.ts', after: undefined },
      { before: 'old.ts', after: 'moved.ts' },
    ]);
  });

  it('given replaced lines, when asking for a range, then only ranges with a new line are touched', () => {
    const lines = parseLines('@@ -10,2 +10,3 @@ context\n-a\n-b\n+a\n+b\n+c\n');

    expect([
      lines.touches(9, 9),
      lines.touches(5, 10),
      lines.touches(12, 20),
      lines.touches(13, 13),
    ]).toEqual([false, true, true, false]);
  });

  it('given removed lines only, when asking for a range, then it is touched if it spans the gap', () => {
    const lines = parseLines('@@ -5,2 +4,0 @@\n-a\n-b\n');

    expect([
      lines.touches(4, 5),
      lines.touches(1, 100),
      lines.touches(1, 4),
      lines.touches(5, 6),
    ]).toEqual([true, true, false, false]);
  });

  it('given changes above a line, when asking where it was, then all of them are counted', () => {
    const lines = parseLines(
      '@@ -2 +2,3 @@\n-a\n+a\n+b\n+c\n@@ -10,2 +11,0 @@\n-x\n-y\n'
    );

    expect([1, 5, 11, 12].map((line) => lines.before(line))).toEqual([
      1, 3, 9, 12,
    ]);
  });
});

describe('a renamed and edited file in a git repository', () => {
  let repository: ReturnType<typeof temporaryDirectory>;
  let base: string;

  beforeEach(() => {
    repository = temporaryDirectory();
    const lines = ['one', 'two', 'three', 'four', 'five', 'six'];
    git('init', '-q', '-b', 'main');
    write({ 'old.ts': lines.join('\n') });
    commit('base');
    base = git('rev-parse', 'HEAD');
    git('checkout', '-q', '-b', 'topic');
    renameSync('old.ts', 'new.ts');
    write({ 'new.ts': ['one', 'added', ...lines.slice(1)].join('\n') });
    commit('topic');
    git('checkout', '-q', 'main');
    write({ 'other.ts': 'later' });
    commit('main moves on');
    git('checkout', '-q', 'topic');
  });

  afterEach(() => repository.remove());

  it('given main moved on, when the changes are read, then they start at the merge base', () => {
    const from = mergeBase('main');

    expect(from).toBe(base);
    expect(readChanges(from)).toEqual([{ before: 'old.ts', after: 'new.ts' }]);
  });

  it('given the rename, when its lines are read, then they are compared with the old file', () => {
    const lines = readLines(base, { before: 'old.ts', file: 'new.ts' });

    expect([
      lines.touches(1, 1),
      lines.touches(2, 2),
      lines.touches(3, 7),
    ]).toEqual([false, true, false]);
    expect(lines.before(3)).toBe(2);
  });
});
