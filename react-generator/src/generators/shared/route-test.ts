import { generateFiles, joinPathFragments, Tree } from '@nx/devkit';

interface RoutedPage {
  importLine: string;
  path: string;
}

/**
 * Adds a test that the router shows the page on its path. A router that was
 * rewritten by hand gets none: the test relies on the shape of the generated one.
 */
export function addRouteTest(tree: Tree, router: string, page: RoutedPage) {
  // the first quoted text of the import line
  const [, module] = page.importLine.split(/['"]/);
  const isGenerated =
    router.includes('export const AppRoutes') && router.includes('useAppHref');
  if (!isGenerated) return;

  generateFiles(tree, joinPathFragments(__dirname, './route-test'), '.', {
    module,
    path: page.path,
    url: page.path.replace(':id', '1'),
    slug: page.path.replace('/', '-').replace(':', ''),
  });
}
