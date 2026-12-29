/** @jest-environment node */
import { Tree, visitNotIgnoredFiles } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import deleteGenerator from '../delete/generator';
import pageGenerator from '../ngrx-page/generator';
import {
  bookOptions,
  generateBookSearch,
  generateBookWorkflow,
} from './book-workflow.test-utils';
import { guidanceViolations } from './guidance-violations.test-utils';
import { unusedSpecDeclarations } from './unused-declarations.test-utils';

const argv = process.argv;
beforeAll(() => {
  process.argv = [...argv, '--non-interactive', '--resource', 'Book'];
  process.argv.push('--pageName', 'Overview', '--pageTitle', 'Overview');
});
afterAll(() => {
  process.argv = argv;
});

function violationsIn(tree: Tree): string[] {
  const found: string[] = [];
  visitNotIgnoredFiles(tree, 'src', (path) => {
    if (path.endsWith('.ts')) {
      found.push(...guidanceViolations(path, tree.read(path, 'utf8') ?? ''));
    }
  });
  return found;
}

it('given every page generator ran, when the app is checked, then it follows its own guidance', async () => {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await generateBookWorkflow(tree);
  await deleteGenerator(tree, bookOptions);
  await pageGenerator(tree, {
    featureName: 'books',
    pageName: 'Overview',
    pageTitle: 'Overview',
  });

  expect(violationsIn(tree)).toEqual([]);
}, 120_000);

it('given a read-only details page, when it is generated, then no editing specs are added', async () => {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await generateBookWorkflow(tree, { editMode: false, allowDelete: false });

  const page = 'src/app/books/pages/book-details/book-details';
  expect(tree.exists(`${page}.effects-cancel.spec.ts`)).toBe(false);
  expect(tree.exists(`${page}.effects-save.spec.ts`)).toBe(false);
}, 120_000);

it.each([true, false])(
  'given editing is %s, when details are generated, then the specs follow the guidance',
  async (editMode) => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await generateBookWorkflow(tree, { editMode, allowDelete: !editMode });

    expect(violationsIn(tree)).toEqual([]);
  },
  120_000
);

it('given a search page only, when it is generated, then its specs declare nothing unused', async () => {
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await generateBookSearch(tree);

  expect(unusedSpecDeclarations(tree)).toEqual([]);
}, 120_000);

it.each([true, false])(
  'given editing is %s, when all pages are generated, then the specs declare nothing unused',
  async (editMode) => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await generateBookWorkflow(tree, { editMode, allowDelete: editMode });
    await deleteGenerator(tree, bookOptions);

    expect(unusedSpecDeclarations(tree)).toEqual([]);
  },
  120_000
);
