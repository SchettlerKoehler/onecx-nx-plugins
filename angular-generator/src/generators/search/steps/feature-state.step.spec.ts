import { createTree } from '@nx/devkit/testing';
import { FeatureStateStep } from './feature-state.step';

const options = {
  featureName: 'books',
  resource: 'Book',
  searchRequestName: 'SearchBookRequest',
  searchResponseName: 'SearchBookResponse',
  serviceName: 'BookAPIService',
  customizeNamingForAPI: false,
  existStrategy: 'skip' as const,
};
const path = 'src/app/books/books.state.ts';
// Assembled so that the fixture is not read as a suppression of this file.
const disable = `/* eslint-${'disable'}  @typescript-eslint/`;

it.each([
  ['an empty state type', 'export type BooksState = Record<never, never>;\n'],
  [
    'an empty state type formatted without semicolons',
    'export type BooksState = Record<never, never>\n',
  ],
  [
    'an empty interface of an earlier generator version',
    `${disable}no-empty-interface */\n` +
      `${disable}no-empty-object-type */\n` +
      'export interface BooksState {}\n',
  ],
])(
  'given %s, when search is added, then the state holds the search state',
  (_name, content) => {
    const tree = createTree();
    tree.write(path, content);

    new FeatureStateStep().process(tree, options);

    const state = tree.read(path, 'utf8');
    expect(state).toContain('export interface BooksState {');
    expect(state).toContain('search: BookSearchState;');
    expect(state).not.toContain('@typescript-eslint');
  }
);
