import { createTree } from '@nx/devkit/testing';
import { searchPageSteps } from './search-page.steps';

it('given an effects spec with the details tests, when the step runs again, then they are not repeated', () => {
  const path = 'src/app/books/pages/book-search/book-search.effects.spec.ts';
  const tree = createTree();
  tree.write(path, '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>\n');
  const step = searchPageSteps()[5];
  const options = {
    featureName: 'books',
    resource: 'Book',
    searchRequestName: 'SearchBooksRequest',
    searchResponseName: 'SearchBooksResponse',
    serviceName: 'BookAPIService',
    customizeNamingForAPI: false,
    existStrategy: 'skip' as const,
  };
  step.process(tree, options);

  step.process(tree, options);

  const spec = tree.read(path, 'utf8') ?? '';
  expect(spec.split("describe('navigateToOrderDetailsPage$'")).toHaveLength(2);
});
