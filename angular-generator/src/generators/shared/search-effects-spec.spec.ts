import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { SearchEffectsSpecStep as DetailsStep } from '../details/steps/search-effects.spec.step';
import { SearchEffectsSpecStep as CreateUpdateStep } from '../create-update/steps/search-effects.spec.step';
import { SearchEffectsSpecStep as DeleteStep } from '../delete/steps/search-effects.spec.step';

const directory = 'src/app/books/pages/book-search';
const options = {
  featureName: 'books',
  resource: 'Book',
  customizeNamingForAPI: false,
  serviceName: 'BookAPIService',
  updateResponseName: 'UpdateBookResponse',
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
  updateRequestName: 'UpdateBookRequest',
  createRequestPropertyName: 'createBookRequest',
  createResponsePropertyName: 'createBookResponse',
  updateRequestPropertyName: 'updateBookRequest',
  updateResponsePropertyName: 'updateBookResponse',
  searchRequestName: 'SearchBooksRequest',
  searchResponseName: 'SearchBooksResponse',
  existStrategy: 'skip' as const,
};

describe('search effect test extensions', () => {
  it.each([
    ['details-first', ['details', 'create', 'delete']],
    ['delete-first', ['delete', 'create', 'details']],
    ['create-first', ['create', 'details', 'delete']],
  ])('generates independent tests in any order: %s', (_label, order) => {
    const tree = createTree();
    tree.write(`${directory}/book-search.effects-test-setup.ts`, '// fixture');
    tree.write(`${directory}/book-search.effects.spec.ts`, '// search tests');
    const steps = {
      details: new DetailsStep(),
      create: new CreateUpdateStep(),
      delete: new DeleteStep(),
    };
    for (const name of order) steps[name].process(tree, options);
    const files = tree
      .listChanges()
      .filter((change) =>
        /book-search\.effects-.*\.spec\.ts$/.test(change.path)
      );
    expect(files).toHaveLength(6);
    const content = files.map(({ path }) => tree.read(path, 'utf8') ?? '');
    expect(content.join('\n').match(/\bit\('/g)).toHaveLength(16);
    for (const source of content) {
      expect(
        ts.transpileModule(source, { reportDiagnostics: true }).diagnostics
      ).toEqual([]);
    }
    for (const name of order) steps[name].process(tree, options);
    expect(
      tree
        .listChanges()
        .filter((change) =>
          /book-search\.effects-.*\.spec\.ts$/.test(change.path)
        )
    ).toHaveLength(6);
    expect(files.map(({ path }) => tree.read(path, 'utf8'))).toEqual(content);
  });
});

it('continues extending existing search specs without a split fixture', () => {
  const tree = createTree();
  const path = `${directory}/book-search.effects.spec.ts`;
  tree.write(
    path,
    `import { PortalDialogService } from '@onecx/angular-accelerator';
import { BookAPIService } from 'src/app/shared/generated';
describe('search effects', () => {
  // <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>
});`
  );
  [new DetailsStep(), new CreateUpdateStep(), new DeleteStep()].forEach(
    (step) => step.process(tree, options)
  );
  const source = tree.read(path, 'utf8') ?? '';
  expect(source.match(/\bit\('/g)).toHaveLength(16);
  expect(source).toContain("describe('navigateToOrderDetailsPage$'");
  expect(source).toContain("describe('createButtonClicked$'");
  expect(source).toContain("describe('deleteButtonClicked$'");
  expect(
    ts.transpileModule(source, { reportDiagnostics: true }).diagnostics
  ).toEqual([]);
});
