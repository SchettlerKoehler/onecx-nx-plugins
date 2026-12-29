import { joinPathFragments, Tree } from '@nx/devkit';
import { readFileSync } from 'fs';

/**
 * The remote module imports the app reducers, and the detail pages of a feature
 * import the shared selectors. The ngrx flavors write their own copies, so this
 * only fills the gap of the plain angular flavor.
 */
export function addNgRxBaseFiles(tree: Tree): void {
  const files = [
    'app.reducers.ts',
    'app.state.ts',
    'shared/selectors/onecx.selectors.ts',
    'shared/selectors/router.selectors.ts',
  ];
  for (const file of files) {
    const target = joinPathFragments('src/app', file);
    if (tree.exists(target)) continue;
    const template = joinPathFragments(
      __dirname,
      '../ngrx/files/src/app',
      `${file}.template`
    );
    tree.write(target, readFileSync(template, 'utf8'));
  }
}
