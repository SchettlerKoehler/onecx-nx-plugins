import { generateFiles, joinPathFragments } from '@nx/devkit';
import { createTree } from '@nx/devkit/testing';
import {
  assertNoGeneratorDirectives,
  assertValidTypeScript,
  getNamedImportNames,
  readTreeFile,
} from './window-message-mock.test-utils';

export const featureOptions = {
  mockApi: 'vi',
  featureFileName: 'books',
  featurePropertyName: 'books',
  featureClassName: 'Books',
  featureConstantName: 'BOOKS',
  resource: 'Book',
  resourceFileName: 'book',
  resourcePropertyName: 'book',
  resourceClassName: 'Book',
  resourceConstantName: 'BOOK',
  serviceName: 'BookAPIService',
  searchRequestName: 'SearchBooksRequest',
  searchResponseName: 'SearchBooksResponse',
  getResponseName: 'GetBookResponse',
  updateRequestName: 'UpdateBookRequest',
  updateResponseName: 'UpdateBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
  editMode: true,
  allowDelete: true,
  standalone: false,
  workspaceName: 'example',
  apiModelPascal: 'Book',
  apiModelPlural: 'Books',
};

describe('window mock in generated specs', () => {
  it.each(['search', 'details'])(
    'generates the %s spec with the shared mock',
    (generator) => assertGeneratedSpec(generator)
  );
});

function assertGeneratedSpec(generator: string): void {
  const tree = createTree();
  generateFiles(
    tree,
    joinPathFragments(__dirname, `../${generator}/files/ngrx`),
    '.',
    featureOptions
  );
  const path = `src/app/books/pages/book-${generator}/book-${generator}.component.spec.ts`;
  const source = readTreeFile(tree, path);
  assertWindowMockUse(tree, generator, source);
  assertNoGeneratorDirectives(source);
  assertValidTypeScript(source);
  expect(new Set(getNamedImportNames(source, path)).size).toBe(
    getNamedImportNames(source, path).length
  );
}

function assertWindowMockUse(
  tree: ReturnType<typeof createTree>,
  generator: string,
  source: string
): void {
  if (generator === 'search') {
    expect(source).toContain('setupSearchWindow()');
    expect(source).toContain('restoreWindow()');
    const setup = readTreeFile(
      tree,
      'src/app/books/pages/book-search/book-search.component-test-setup.ts'
    );
    expect(setup).toContain("from '../../../testing/window-message.mock'");
    expect(setup).toContain('restoreEvents()');
    return;
  }
  expect(source).toContain("from '../../../testing/window-message.mock'");
  expect(source).toContain('restoreWindowEvents()');
}
