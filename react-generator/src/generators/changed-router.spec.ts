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

let errors: jest.SpyInstance;
beforeEach(() => {
  process.argv = ['node', 'nx', '--non-interactive'];
  errors = jest.spyOn(console, 'error').mockImplementation();
});
afterEach(() => errors.mockRestore());
afterAll(() => {
  process.argv = argv;
});

describe('a router the user changed', () => {
  const router = (routes: string) =>
    `export const Routes = ({ href }) => {\n${routes}\n  return null;\n};\n`;

  it.each([
    [
      'memoized routes',
      router('  const all = useMemo(() => { return []; }, []);'),
    ],
    ['an empty routes array', router('  const routes = [];')],
    ['a trailing comma', router('  const routes = [\n    {},\n  ];')],
  ])(
    'given %s, when a feature is added, then its route joins them',
    async (_name, content) => {
      const tree = await createShopApp();
      tree.write(ROUTER, content);

      await feature(tree, 'story');

      expect(read(tree, ROUTER)).toContain('path: `${href}/story`');
      expect(read(tree, ROUTER)).not.toContain(',,');
    }
  );

  it.each([
    ['is empty', ''],
    ['has no routes array', 'export const Routes = () => null;\n'],
  ])(
    'given it %s, when a feature is added, then it fails',
    async (_name, content) => {
      const tree = await createShopApp();
      tree.write(ROUTER, content);

      await expect(feature(tree, 'story')).rejects.toThrow(
        'Could not insert the feature route'
      );
    }
  );

  it('given no router, when a feature is added, then it warns and goes on', async () => {
    const tree = await createShopApp();
    tree.delete(ROUTER);
    const warn = jest.spyOn(console, 'warn').mockImplementation();

    await feature(tree, 'story');

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not found'));
    warn.mockRestore();
  });

  it('given a route that shows the feature, when the feature is added, then the router is kept', async () => {
    const tree = await createShopApp();
    const content = router('  const routes = [{ element: <StoryFeature /> }];');
    tree.write(ROUTER, content);

    await feature(tree, 'story');

    expect(read(tree, ROUTER)).toContain('element: <StoryFeature />');
    expect(read(tree, ROUTER)).not.toContain('pages/story');
  });

  it('given a route for the path of a page, when the page is added, then no second route is added', async () => {
    const tree = await createShopApp();
    tree.write(
      ROUTER,
      router('  const routes = [{ path: `${href}/book/summary` }];')
    );

    await page(tree);

    expect(read(tree, ROUTER)).not.toContain('<SummaryPage />');
  });

  it('given the import of a page, when the page is added, then it is not imported twice', async () => {
    const tree = await createShopApp();
    const line = "import SummaryPage from './pages/book/summary/summary.page';";
    tree.write(ROUTER, `${line}\n${read(tree, ROUTER)}`);

    await page(tree);

    expect(read(tree, ROUTER).match(/import SummaryPage /g)).toHaveLength(1);
  });

  it('given no router and a feature showing a page, when a search is added, then the missing route is reported', async () => {
    const tree = await createShopApp();
    await page(tree);
    tree.delete(ROUTER);

    await search(tree);

    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining('Could not insert the route')
    );
  });

  it.each([
    ['details', details],
    ['page', page],
  ])(
    'given no router, when %s is added, then the missing router is reported',
    async (_name, generate) => {
      const tree = await createShopApp();
      await search(tree);
      tree.delete(ROUTER);

      await generate(tree);

      expect(errors).toHaveBeenCalledWith(
        'React route file not found. Expected src/router.tsx'
      );
    }
  );
});
