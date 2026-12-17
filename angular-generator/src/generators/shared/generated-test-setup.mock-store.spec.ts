import { generateFiles, joinPathFragments } from '@nx/devkit';
import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { featureOptions } from './window-message-mock-generators.spec';
import { readTreeFile } from './window-message-mock.test-utils';

/** Root key the generated feature reducer registers through `createFeature`. */
const FEATURE_ROOT = 'books';
/** Root keys the templates emitted before the feature level was added. */
const PREVIOUS_ROOTS = [
  'customDataObjectSearch',
  'bookSearch',
  'customDataObject',
];
/** Files that build the `provideMockStore` initial state. */
const MOCK_STORE_FILES = [
  'effects-test-setup.ts',
  'component-test-providers.ts',
];

describe('mock store root in generated test setups', () => {
  it.each(['details', 'search'])(
    'the %s generator nests its state under the feature',
    (generator) => expectMockStoreRoot(generator, FEATURE_ROOT)
  );

  it.each(PREVIOUS_ROOTS)(
    'no generated test setup roots the store at %s',
    (previousRoot) => expectNoMockStoreRoot(previousRoot)
  );
});

function expectMockStoreRoot(generator: string, root: string): void {
  for (const file of MOCK_STORE_FILES) {
    expect(mockStoreRoot(renderPage(generator, file))).toBe(root);
  }
}

function expectNoMockStoreRoot(previousRoot: string): void {
  for (const generator of ['details', 'search']) {
    for (const file of MOCK_STORE_FILES) {
      expect(renderPage(generator, file)).not.toContain(previousRoot);
    }
  }
}

/** Key of the single property passed as `provideMockStore({ ... })`. */
function mockStoreRoot(source: string): string {
  const parsed = ts.createSourceFile(
    'generated.ts',
    source,
    ts.ScriptTarget.Latest,
    true
  );
  const call = findCall(parsed, 'provideMockStore');
  expect(call).toBeDefined();
  return rootKey((call as ts.CallExpression).arguments[0]);
}

/** Key of the object literal nested in the single `provideMockStore` property. */
function rootKey(argument: ts.Expression): string {
  expect(ts.isObjectLiteralExpression(argument)).toBe(true);
  const [property] = (argument as ts.ObjectLiteralExpression).properties;
  expect(ts.isPropertyAssignment(property)).toBe(true);
  const initializer = (property as ts.PropertyAssignment).initializer;
  expect(ts.isObjectLiteralExpression(initializer)).toBe(true);
  const [root] = (initializer as ts.ObjectLiteralExpression).properties;
  expect(ts.isPropertyAssignment(root)).toBe(true);
  return (root as ts.PropertyAssignment).name.getText();
}

function findCall(node: ts.Node, callee: string): ts.CallExpression | undefined {
  if (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === callee
  ) {
    return node;
  }
  return ts.forEachChild(node, (child) => findCall(child, callee));
}

function renderPage(generator: string, file: string): string {
  const tree = createTree();
  generateFiles(
    tree,
    joinPathFragments(__dirname, `../${generator}/files/ngrx`),
    '.',
    featureOptions
  );
  return readTreeFile(
    tree,
    `src/app/books/pages/book-${generator}/book-${generator}.${file}`
  );
}