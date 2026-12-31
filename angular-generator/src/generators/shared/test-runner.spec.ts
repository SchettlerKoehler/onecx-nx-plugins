/** @jest-environment node */
import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import deleteGenerator from '../delete/generator';
import ngrxPageGenerator from '../ngrx-page/generator';
import { bookOptions, generateBookWorkflow } from './book-workflow.test-utils';

const PAGES = 'src/app/books';

/** The specs and spec setups that the page generators wrote. */
function generatedSpecs(tree: Tree, directory = PAGES): string[] {
  return tree.children(directory).flatMap((child) => {
    const path = `${directory}/${child}`;
    if (!tree.isFile(path)) return generatedSpecs(tree, path);
    return /(spec|test-setup)\.ts$/.test(path)
      ? [tree.read(path, 'utf8') as string]
      : [];
  });
}

async function generatePages(prepare: (tree: Tree) => void): Promise<string> {
  const tree = createTreeWithEmptyWorkspace();
  // The app itself always uses Vitest; the file only marks what the pages see.
  prepare(tree);
  await generateBookWorkflow(tree);
  await deleteGenerator(tree, bookOptions);
  await ngrxPageGenerator(tree, {
    featureName: 'books',
    pageName: 'Summary',
    pageTitle: 'Summary',
  });
  return generatedSpecs(tree).join('\n');
}

describe('test runner of the generated page specs', () => {
  it('given an app without a Jest configuration, when pages are added, then their specs use Vitest only', async () => {
    const specs = await generatePages(() => undefined);

    expect(specs).toContain('vi.spyOn(');
    expect(specs).toContain("vi.mock('@onecx/ngrx-accelerator'");
    expect(specs).toContain("import { vi, type Mocked } from 'vitest'");
    expect(specs).not.toMatch(/\bjest\b|<%/);
  }, 300000);

  it('given an app with a Jest configuration, when pages are added, then their specs use Jest only', async () => {
    const specs = await generatePages((tree) =>
      tree.write('jest.config.ts', 'export default {};')
    );

    expect(specs).toContain('jest.spyOn(');
    expect(specs).toContain("jest.mock('@onecx/ngrx-accelerator'");
    expect(specs).toContain("import { jest } from '@jest/globals'");
    expect(specs).not.toMatch(/\bvi\.|'vitest'|<%/);
  }, 300000);
});
