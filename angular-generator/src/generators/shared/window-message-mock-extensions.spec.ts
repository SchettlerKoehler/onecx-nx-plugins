import { createTree } from '@nx/devkit/testing';
import { SearchTestsStep as DeleteSearchTestsStep } from '../delete/steps/search-tests.step';
import { SearchComponentTestsStep } from '../details/steps/search-component-spec.step';
import { SearchTestsStep as CreateUpdateSearchTestsStep } from '../create-update/steps/search-tests.step';
import {
  assertNoGeneratorDirectives,
  assertValidTypeScript,
  expectImportedOnce,
  getNamedImportNames,
  readTreeFile,
} from './window-message-mock-test-helpers';

const searchOptions = {
  featureName: 'books',
  resource: 'Book',
  customizeNamingForAPI: false,
  serviceName: 'BookAPIService',
  searchRequestName: 'SearchBooksRequest',
  searchResponseName: 'SearchBooksResponse',
  updateResponseName: 'UpdateBookResponse',
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
  updateRequestName: 'UpdateBookRequest',
  createRequestPropertyName: 'createBookRequest',
  createResponsePropertyName: 'createBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
  existStrategy: 'skip' as const,
};

const searchPath =
  'src/app/books/pages/book-search/book-search.component.spec.ts';

describe('search spec extensions', () => {
  it.each(['delete-first', 'details-first'])(
    'avoids duplicate imports when extending in %s order',
    (order) => assertExtensionOrder(order)
  );

  it('restores extension imports removed from a search-only spec', () => {
    assertRestoredImports();
  });
});

function assertExtensionOrder(order: string): void {
  const tree = createTree();
  tree.write(
    searchPath,
    `import { ColumnType, RowListGridData } from '@onecx/angular-accelerator';
describe('search', () => {
  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>
});`
  );
  const steps =
    order === 'delete-first'
      ? [new DeleteSearchTestsStep(), new SearchComponentTestsStep()]
      : [new SearchComponentTestsStep(), new DeleteSearchTestsStep()];
  steps.forEach((step) => step.process(tree, searchOptions));
  const source = readTreeFile(tree, searchPath);
  expect(source.match(/\bRowListGridData\b/g)).toHaveLength(2);
  expect(source).toContain(
    "const row = { id: '1' } as Parameters<typeof component.delete>[0]"
  );
  assertNoGeneratorDirectives(source);
  assertValidTypeScript(source);
}

function assertRestoredImports(): void {
  const tree = createTree();
  writeSearchOnlyFixture(tree);
  processAllSearchSteps(tree);
  const source = readTreeFile(tree, searchPath);
  expectImportedOnce(getNamedImportNames(source, searchPath), [
    'bookSearchActions',
    'selectBookSearchViewModel',
    'baseBookSearchViewModel',
    'ColumnType',
    'RowListGridData',
  ]);
  assertValidTypeScript(source);
}

function writeSearchOnlyFixture(tree: ReturnType<typeof createTree>): void {
  const directory = 'src/app/books/pages/book-search';
  tree.write(`${directory}/book-search.component-test-setup.ts`, '// fixture');
  tree.write(
    searchPath,
    `import { setupSearchComponent, setupSearchWindow } from './book-search.component-test-setup';
// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>`
  );
}

function processAllSearchSteps(tree: ReturnType<typeof createTree>): void {
  [
    new SearchComponentTestsStep(),
    new CreateUpdateSearchTestsStep(),
    new DeleteSearchTestsStep(),
  ].forEach((step) => step.process(tree, searchOptions));
}
