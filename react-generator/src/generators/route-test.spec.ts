/** @jest-environment node */

import {
  ROUTER,
  createShopApp,
  details,
  feature,
  page,
  read,
  search,
} from '../testing/shop-app';

const argv = process.argv;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
});
afterAll(() => {
  process.argv = argv;
});

describe('tests of the generated routes', () => {
  it('given a new app, when a feature is added, then a test opens its route', async () => {
    const tree = await createShopApp();

    const test = read(tree, 'src/router.book.test.tsx');

    expect(test).toContain("vi.mock('./pages/book'");
    expect(test).toContain("initialEntries={['/app/book']}");
  });

  it('given a page, a search with its own route and details, when added, then a test opens each route', async () => {
    const tree = await createShopApp();
    await page(tree);
    await search(tree);

    await details(tree);

    expect(read(tree, 'src/router.book-summary.test.tsx')).toContain(
      "initialEntries={['/app/book/summary']}"
    );
    expect(read(tree, 'src/router.book-book-search.test.tsx')).toContain(
      "vi.mock('./pages/book/book-search/book-search.page'"
    );
    expect(read(tree, 'src/router.book-id.test.tsx')).toContain(
      "initialEntries={['/app/book/1']}"
    );
  });

  it.each([
    ['without AppRoutes', 'export const Routes = ({ useAppHref }) => {\n'],
    ['without useAppHref', 'export const AppRoutes = () => {\n'],
  ])(
    'given a router the user rewrote %s, when a feature is added, then it gets no route test',
    async (_name, head) => {
      const tree = await createShopApp();
      tree.write(ROUTER, `${head}  const routes = [];\n  return null;\n};\n`);

      await feature(tree, 'story');

      expect(tree.exists('src/router.story.test.tsx')).toBe(false);
    }
  );
});
