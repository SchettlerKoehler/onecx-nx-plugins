import { scopeOf, tool } from './mutation.test-utils';

interface Change {
  before?: string;
  after?: string;
}
interface Plan {
  sources: { file: string; before?: string; testsChanged: boolean }[];
  unmatched: string[];
  notMutated: string[];
}
const { mutationPlan, namesStryker } = tool<{
  mutationPlan(
    changes: Change[],
    exists: (file: string) => boolean,
    scope: unknown
  ): Plan;
  namesStryker(
    changes: Change[],
    read: (file: string) => string
  ): (string | undefined)[];
}>('mutation-files');

const SOURCES = [
  'src/pages/book/book-search.page.tsx',
  'src/pages/book/book-search.types.ts',
  'src/pages/book/index.tsx',
  'src/components/book-form.tsx',
  'src/hooks/useBook.ts',
  'src/api/generated/api.ts',
  'src/vite-env.d.ts',
  'src/main.tsx',
  'src/bootstrap.ts',
  'src/setupTests.ts',
];

const modified = (file: string) => ({ before: file, after: file });
const plan = (...changes: Change[]) =>
  mutationPlan(changes, (file) => SOURCES.includes(file), scopeOf('react'));
const mutated = (...files: string[]) =>
  plan(...files.map(modified)).sources.map(({ file }) => file);

describe('mutationPlan of a React application', () => {
  const page = 'src/pages/book/book-search.page.tsx';

  it('given a changed source, when planning, then it is mutated without a comparison', () => {
    const result = plan(modified(page));

    expect(result.sources).toEqual([
      { file: page, before: page, testsChanged: false },
    ]);
  });

  it('given a changed test and its changed source, when planning, then the source is listed once and compared', () => {
    const result = plan(
      modified('src/pages/book/book-search.page.test.tsx'),
      modified(page)
    );

    expect(result.sources).toEqual([
      { file: page, before: page, testsChanged: true },
    ]);
  });

  it.each([
    ['src/pages/book/book-search.test.tsx', page],
    ['src/pages/book/book-search.view.test.tsx', page],
    ['src/pages/book/index.test.tsx', 'src/pages/book/index.tsx'],
    ['src/components/book-form.test.tsx', 'src/components/book-form.tsx'],
    ['src/hooks/useBook.spec.tsx', 'src/hooks/useBook.ts'],
  ])(
    'given only %s changes, when planning, then %s is mutated',
    (test, source) => {
      expect(mutated(test)).toEqual([source]);
    }
  );

  it('given a test without a source of its name, when planning, then it is reported as unmatched', () => {
    const test = 'src/pages/other.test.tsx';

    const result = plan(modified(test));

    expect(result).toEqual({ sources: [], unmatched: [test], notMutated: [] });
  });

  it('given files that are neither sources nor tests, when planning, then nothing is mutated', () => {
    expect(
      mutated(
        'src/api/generated/api.ts',
        'src/vite-env.d.ts',
        'src/main.tsx',
        'src/bootstrap.ts',
        'src/setupTests.ts',
        'README.md'
      )
    ).toEqual([]);
  });

  it('given changed files the check cannot judge, when planning, then those under src are listed', () => {
    const result = plan(
      modified('src/styles.css'),
      { before: 'src/main.tsx' },
      modified('README.md')
    );

    expect(result.notMutated).toEqual(['src/styles.css', 'src/main.tsx']);
  });

  it('given a source whose name Stryker would misread, when planning, then it is refused', () => {
    expect(() => mutated('src/a,b.ts')).toThrow('Rename src/a,b.ts');
  });

  it('given a deleted source, when planning, then it is not mutated', () => {
    expect(plan({ before: 'src/removed.ts' }).sources).toEqual([]);
  });

  it('given a deleted test, when planning, then its source is mutated and compared', () => {
    const result = plan({ before: 'src/components/book-form.test.tsx' });

    expect(result.sources).toEqual([
      {
        file: 'src/components/book-form.tsx',
        before: 'src/components/book-form.tsx',
        testsChanged: true,
      },
    ]);
  });

  it('given a new test, when planning, then its source is mutated without a comparison', () => {
    const result = plan({ after: 'src/components/book-form.test.tsx' });

    expect(result.sources[0].testsChanged).toBe(false);
  });

  it('given a moved source and its deleted test, when planning, then the source is compared with its old path', () => {
    const result = plan(
      {
        before: 'src/old/book-form.tsx',
        after: 'src/components/book-form.tsx',
      },
      { before: 'src/old/book-form.test.tsx' }
    );

    expect(result.sources).toEqual([
      {
        file: 'src/components/book-form.tsx',
        before: 'src/old/book-form.tsx',
        testsChanged: true,
      },
    ]);
  });

  it('given a test that became a source, when planning, then all of it is new', () => {
    const result = plan({
      before: 'src/hooks/useBook.test.ts',
      after: 'src/hooks/useBook.ts',
    });

    expect(result.sources[0].before).toBeUndefined();
  });
});

describe('mutationPlan of an Angular application', () => {
  const page = 'src/app/book/pages/book-search/book-search';
  const sources = [
    `${page}.component.ts`,
    `${page}.effects.ts`,
    `${page}.reducers.ts`,
    'src/app/app.module.ts',
    'src/app/testing/window-message.mock.ts',
    'src/app/shared/generated/api.ts',
    'src/main.ts',
    'src/bootstrap.ts',
    'src/test-setup.ts',
    'src/environments/environment.prod.ts',
  ];
  const angularPlan = (...files: string[]) =>
    mutationPlan(
      files.map(modified),
      (file) => sources.includes(file),
      scopeOf('angular')
    );

  it.each([
    [`${page}.component.spec.ts`, `${page}.component.ts`],
    [`${page}.component-header.spec.ts`, `${page}.component.ts`],
    [`${page}.effects-export.spec.ts`, `${page}.effects.ts`],
    [`${page}.effects-test-setup.ts`, `${page}.effects.ts`],
    [`${page}.component-test-providers.ts`, `${page}.component.ts`],
    [`${page}.harness.ts`, `${page}.component.ts`],
    [`${page}.reducers.spec.ts`, `${page}.reducers.ts`],
    ['src/app/app.module.spec.ts', 'src/app/app.module.ts'],
  ])(
    'given only the test code %s changes, when planning, then %s is mutated and compared',
    (test, source) => {
      const result = angularPlan(test);

      expect(result.sources).toEqual([
        { file: source, before: source, testsChanged: true },
      ]);
    }
  );

  it('given start files, generated code and test support, when planning, then nothing is mutated', () => {
    const result = angularPlan(
      'src/app/testing/window-message.mock.ts',
      'src/app/shared/generated/api.ts',
      'src/main.ts',
      'src/bootstrap.ts',
      'src/test-setup.ts',
      'src/environments/environment.prod.ts'
    );

    expect(result.sources).toEqual([]);
  });
});

describe('namesStryker', () => {
  it('given changed files with a name of Stryker, when looking for them, then only those under src are listed', () => {
    const contents: Record<string, string> = {
      'src/a.test.ts': 'if (globalThis.__stryker__) fail()',
      'src/a.ts': 'const industryCovered = true',
      'tools/a.cjs': '__stryker__',
    };
    const changes = [
      ...Object.keys(contents).map(modified),
      { before: 'src/removed.ts' },
    ];

    const result = namesStryker(changes, (file) => contents[file]);

    expect(result).toEqual(['src/a.test.ts']);
  });
});
