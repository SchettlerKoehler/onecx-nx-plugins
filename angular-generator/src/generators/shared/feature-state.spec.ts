/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import detailsGenerator from '../details/generator';
import featureGenerator from '../feature/generator';
import pageGenerator from '../ngrx-page/generator';
import presetGenerator from '../preset/generator';
import searchGenerator from '../search/generator';
import { bookOptions } from './book-workflow.test-utils';

const argv = process.argv;
beforeAll(() => {
  process.argv = [...argv, '--non-interactive', '--resource', 'Book'];
  process.argv.push('--pageName', 'Overview', '--pageTitle', 'Overview');
});
afterAll(() => {
  process.argv = argv;
});

async function generateFeature(): Promise<Tree> {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await presetGenerator(tree, { name: 'example', flavor: 'ngrx' });
  await featureGenerator(tree, {
    name: 'books',
    resource: 'Book',
    customizeNamingForAPI: false,
    existStrategy: 'skip',
  });
  return tree;
}

function featureState(tree: Tree): string {
  return tree.read('src/app/books/books.state.ts', 'utf8') ?? '';
}

function addPage(tree: Tree) {
  return pageGenerator(tree, {
    featureName: 'books',
    pageName: 'Overview',
    pageTitle: 'Overview',
  });
}

function addDetails(tree: Tree) {
  return detailsGenerator(tree, {
    ...bookOptions,
    getResponseName: 'GetBookResponse',
    editMode: true,
    allowDelete: true,
  });
}

it('given a new feature, when a page is added, then the state holds the page state', async () => {
  const tree = await generateFeature();

  await addPage(tree);

  expect(featureState(tree)).toContain('overview: OverviewState');
  expect(featureState(tree)).toContain('import { OverviewState }');
}, 120_000);

it('given a new feature, when details are added, then the state holds the details state', async () => {
  const tree = await generateFeature();

  await addDetails(tree);

  expect(featureState(tree)).toContain('details: BookDetailsState');
  expect(featureState(tree)).toContain('import { BookDetailsState }');
}, 120_000);

it('given a feature with details, when search is added, then the state holds both', async () => {
  const tree = await generateFeature();
  await addDetails(tree);

  await searchGenerator(tree, {
    ...bookOptions,
    existStrategy: 'skip',
    searchRequestName: 'SearchBooksRequest',
    searchResponseName: 'SearchBooksResponse',
  });

  expect(featureState(tree)).toContain('details: BookDetailsState');
  expect(featureState(tree)).toContain('search: BookSearchState');
}, 120_000);
