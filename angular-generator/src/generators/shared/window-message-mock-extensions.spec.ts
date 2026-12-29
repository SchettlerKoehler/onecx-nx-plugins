import { createTree } from '@nx/devkit/testing';
import { GeneratorStep } from './generator.utils';
import { SearchTestsStep as DeleteSearchTestsStep } from '../delete/steps/search-tests.step';
import { SearchComponentTestsStep } from '../details/steps/search-component-spec.step';
import { SearchTestsStep as CreateUpdateSearchTestsStep } from '../create-update/steps/search-tests.step';
import {
  assertNoGeneratorDirectives,
  assertValidTypeScript,
  expectImportedOnce,
  getNamedImportNames,
  readTreeFile,
} from './window-message-mock.test-utils';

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

  it('given an already extended spec, when the delete step runs again, then its test is inserted once', () => {
    assertDeleteStepRunsTwice();
  });

  it('given an already extended spec, when the create/update step runs again, then its tests are inserted once', () => {
    assertCreateUpdateStepRunsTwice();
  });

  it('given an already extended spec, when both search-tests steps run again, then every test is inserted once', () => {
    assertSearchTestsStepsRunTwice();
  });

  it('given an already extended spec, when both search-tests steps run again, then no imports are duplicated', () => {
    assertImportsStaySingleAfterSecondRun();
  });
});

function assertDeleteStepRunsTwice(): void {
  const tree = createTree();
  writeSearchOnlyFixture(tree);
  const step = new DeleteSearchTestsStep();
  step.process(tree, searchOptions);
  step.process(tree, searchOptions);
  assertInsertedOnce(
    "it('given a result row, when it is deleted, then deleting that row is requested', () => {",
    readTreeFile(tree, searchPath)
  );
}

function assertCreateUpdateStepRunsTwice(): void {
  const tree = createTree();
  writeSearchOnlyFixture(tree);
  const step = new CreateUpdateSearchTestsStep();
  step.process(tree, searchOptions);
  step.process(tree, searchOptions);
  const source = readTreeFile(tree, searchPath);
  assertInsertedOnce(
    "it('given a result row, when its edit button is clicked, then editing that row is requested', async () => {",
    source
  );
  assertInsertedOnce(
    "it('given the search page, when create is clicked, then creation is requested', async () => {",
    source
  );
  assertNoGeneratorDirectives(source);
}

function assertSearchTestsStepsRunTwice(): void {
  const tree = createTree();
  writeSearchOnlyFixture(tree);
  const steps = createSearchTestsSteps();
  steps.forEach((step) => step.process(tree, searchOptions));
  steps.forEach((step) => step.process(tree, searchOptions));
  assertSearchTestsInsertedOnce(readTreeFile(tree, searchPath));
}

function assertImportsStaySingleAfterSecondRun(): void {
  const tree = createTree();
  writeSearchOnlyFixture(tree);
  const steps = createSearchTestsSteps();
  steps.forEach((step) => step.process(tree, searchOptions));
  steps.forEach((step) => step.process(tree, searchOptions));
  const source = readTreeFile(tree, searchPath);
  expectImportedOnce(getNamedImportNames(source, searchPath), [
    'bookSearchActions',
    'selectBookSearchViewModel',
    'baseBookSearchViewModel',
    'ColumnType',
  ]);
  assertNoGeneratorDirectives(source);
  assertValidTypeScript(source);
}

function assertSearchTestsInsertedOnce(source: string): void {
  assertInsertedOnce(
    "it('given a result row, when its edit button is clicked, then editing that row is requested', async () => {",
    source
  );
  assertInsertedOnce(
    "it('given the search page, when create is clicked, then creation is requested', async () => {",
    source
  );
  assertInsertedOnce(
    "it('given a result row, when it is deleted, then deleting that row is requested', () => {",
    source
  );
  assertNoGeneratorDirectives(source);
  assertValidTypeScript(source);
}

function assertInsertedOnce(testTitle: string, source: string): void {
  expect(countOccurrences(source, testTitle)).toBe(1);
  expect(source).not.toContain('Generator Failure occurred!');
}

function countOccurrences(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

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
  createSearchSteps().forEach((step) => step.process(tree, searchOptions));
}

function createSearchSteps(): GeneratorStep<typeof searchOptions>[] {
  return [
    new SearchComponentTestsStep(),
    new CreateUpdateSearchTestsStep(),
    new DeleteSearchTestsStep(),
  ] as GeneratorStep<typeof searchOptions>[];
}

// The details step is skipped by its generator on a rerun rather than guarding
// itself, so the double-run scenarios exercise only the two search-tests steps.
function createSearchTestsSteps(): GeneratorStep<typeof searchOptions>[] {
  return [
    new CreateUpdateSearchTestsStep(),
    new DeleteSearchTestsStep(),
  ] as GeneratorStep<typeof searchOptions>[];
}
