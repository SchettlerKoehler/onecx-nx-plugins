import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { ensureRowListGridDataImport } from '../search/steps/row-list-grid-data-import';
import { AppModuleStep } from '../search/steps/app-module.step';
import { isAlreadyGenerated } from './already-generated';
import { searchOptions } from './generator-failures.test-utils';
import { ensureEffectsArray } from './empty-effects.utils';
import { addFeatureStateMember } from './feature-state';
import { organizeChangedImports } from './organize-imports';
import { ensurePortalDialogProvider } from './portal-dialog-provider.utils';
import { assertNgRxProject } from './preconditions';
import { missingSearchEffectsImports } from './search-effects-imports';
import { writeSearchEffectSuites } from './search-effects-spec';
import { ensureSpecImport } from './spec-import';

const tree = () => createTreeWithEmptyWorkspace();

describe('given a file that does not exist', () => {
  it('when a marker is looked up, then nothing was generated', () => {
    const result = isAlreadyGenerated(tree(), 'absent.ts', 'marker');

    expect(result).toBe(false);
  });

  it('when its effects array is ensured, then no file is created', () => {
    const workspace = tree();

    ensureEffectsArray(workspace, 'absent.module.ts');

    expect(workspace.exists('absent.module.ts')).toBe(false);
  });

  it.each([
    [
      'the dialog provider is added',
      () => ensurePortalDialogProvider(tree(), 'absent.ts'),
      'Cannot configure dialog providers',
    ],
    [
      'the grid data import is added',
      () => ensureRowListGridDataImport(tree(), 'absent.ts'),
      'File not found: absent.ts',
    ],
    [
      'a spec import is added',
      () => ensureSpecImport(tree(), 'absent.ts', { symbol: 'a', module: 'b' }),
      'Missing spec: absent.ts',
    ],
    [
      'a feature state member is added',
      () =>
        addFeatureStateMember(tree(), {
          featureName: 'books',
          member: 'search: BookSearchState;',
          importLine: '',
        }),
      'File not found: src/app/books/books.state.ts',
    ],
  ])('when %s, then it fails with the path', (_name, action, message) => {
    expect(action).toThrow(message);
  });
});

describe('given a module that imports but does not provide the dialog service', () => {
  it('when the provider is added, then the import is not repeated', () => {
    const workspace = tree();
    workspace.write(
      'a.module.ts',
      "import { providePortalDialogService } from '@onecx/angular-accelerator';\nconst m = { providers: [] };\n"
    );

    ensurePortalDialogProvider(workspace, 'a.module.ts');

    const result = workspace.read('a.module.ts', 'utf8') as string;
    expect(result).toContain('providers: [providePortalDialogService(), ]');
    expect(
      result.match(/import \{ providePortalDialogService \}/g)
    ).toHaveLength(1);
  });
});

describe('given a workspace without NgRx', () => {
  it('when a page is about to be generated, then it is refused', () => {
    const workspace = tree();

    expect(() => assertNgRxProject(workspace)).toThrow(
      'Currently only NgRx projects are supported.'
    );
  });
});

describe('given a namespace import of rxjs', () => {
  it('when the missing effect imports are listed, then the operators are still added', () => {
    const content = "import * as rx from 'rxjs';\n";

    const result = missingSearchEffectsImports(content, {
      resourceFileName: 'book',
      resourcePropertyName: 'book',
    });

    expect(result).toContain(
      "catchError, map, mergeMap, of, switchMap } from 'rxjs'"
    );
  });
});

describe('given a changed file without imports', () => {
  it('when imports are organized, then it stays as it is', () => {
    const workspace = tree();
    workspace.write('a.ts', 'export const a = 1;\n');

    organizeChangedImports(workspace);

    expect(workspace.read('a.ts', 'utf8')).toBe('export const a = 1;\n');
  });
});

describe('given a module that already provides the dialog service', () => {
  it('when the search adapts the app module, then it stays as it is', () => {
    const workspace = tree();
    const module =
      "import { providePortalDialogService } from '@onecx/angular-accelerator';\nconst m = { providers: [providePortalDialogService()] };\n";
    workspace.write('src/app/app.module.ts', module);

    new AppModuleStep().process(workspace, searchOptions('books', 'Book'));

    expect(workspace.read('src/app/app.module.ts', 'utf8')).toBe(module);
  });
});

describe('given a file that imports the grid data type under its own name', () => {
  it('when the import is ensured, then it is not repeated', () => {
    const workspace = tree();
    const content =
      "import { RowListGridData as RowListGridData } from '@onecx/angular-accelerator';\n";
    workspace.write('a.ts', content);

    ensureRowListGridDataImport(workspace, 'a.ts');

    expect(workspace.read('a.ts', 'utf8')).toBe(content);
  });
});

describe('search effect suites', () => {
  const options = { featureName: 'books', resource: 'Book' };
  const directory = 'src/app/books/pages/book-search';

  it.each([
    [
      'a statement that is no call',
      'const a = 1;',
      'Expected an effect test suite',
    ],
    [
      'a call that is not describe',
      "it('x', () => {});",
      'Expected a named effect test suite',
    ],
    [
      'a suite without a block',
      "describe('x', () => 1);",
      'Expected a named effect test suite',
    ],
  ])(
    'given %s, when written, then it is rejected',
    (_name, source, message) => {
      const write = () =>
        writeSearchEffectSuites(tree(), { ...options, source });

      expect(write).toThrow(message);
    }
  );

  it('given a suite without selectors, when written, then none are imported', () => {
    const workspace = tree();

    writeSearchEffectSuites(workspace, {
      ...options,
      source: "describe('plain$', () => { it('x', () => effects); });",
    });

    const result = workspace.read(
      `${directory}/book-search.effects-plain.spec.ts`,
      'utf8'
    ) as string;
    expect(result).not.toContain('book-search.selectors');
    expect(
      ts.transpileModule(result, { reportDiagnostics: true }).diagnostics
    ).toEqual([]);
  });
});
