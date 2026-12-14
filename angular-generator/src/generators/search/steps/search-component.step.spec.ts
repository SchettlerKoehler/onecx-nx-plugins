import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { SearchComponentStep as DetailsStep } from '../../details/steps/search-component.step';
import { SearchComponentStep as CreateUpdateStep } from '../../create-update/steps/search-component.step';
import { SearchComponentStep as DeleteStep } from '../../delete/steps/search-component.step';
import { SearchGeneratorSchema } from '../schema';
import { countRowListGridDataImports } from '../../shared/search-component.test-utils';

const path = 'src/app/books/pages/book-search/book-search.component.ts';
const options = {
  featureName: 'books',
  resource: 'Book',
  customizeNamingForAPI: false,
  serviceName: 'BookAPIService',
  searchRequestName: 'SearchBookRequest',
  searchResponseName: 'SearchBookResponse',
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
  createRequestPropertyName: 'createBookRequest',
  createResponsePropertyName: 'createBookResponse',
  updateRequestName: 'UpdateBookRequest',
  updateResponseName: 'UpdateBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
};

describe('search component edits', () => {
  it.each([
    [
      "import { Action } from '@onecx/angular-accelerator'",
      ['details', 'create', 'delete'],
    ],
    [
      'import { Action, RowListGridData } from "@onecx/angular-accelerator";',
      ['delete', 'create', 'details'],
    ],
    [
      "import { RowListGridData as GridData } from '@onecx/angular-accelerator';",
      ['create', 'details', 'delete'],
    ],
  ])('preserves valid imports and methods for %s', (existingImport, order) => {
    const tree = createTree();
    tree.write(
      path,
      `${existingImport}
class BookSearchComponent {
  headerActions() { const actions: Action[] = []; return actions; }
  resetSearch() {}
}`
    );
    const steps = {
      details: () =>
        new DetailsStep().process(tree, {
          ...options,
          existStrategy: 'skip',
        } satisfies SearchGeneratorSchema),
      create: () => new CreateUpdateStep().process(tree, options),
      delete: () => new DeleteStep().process(tree, options),
    };
    for (const step of order) steps[step]();

    const content = tree.read(path, 'utf8');
    if (content === null) throw new Error(`Missing generated file: ${path}`);
    const diagnostics = ts.transpileModule(content, {
      fileName: path,
      reportDiagnostics: true,
    }).diagnostics;
    expect(diagnostics?.map((diagnostic) => diagnostic.code)).toEqual([]);
    expect(countRowListGridDataImports(path, content)).toBe(1);
    for (const method of ['details', 'create', 'edit', 'delete']) {
      expect(content).toMatch(new RegExp(`\\b${method}\\(`));
    }
  });
});
