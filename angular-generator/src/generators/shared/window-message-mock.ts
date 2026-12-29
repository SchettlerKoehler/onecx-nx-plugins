import { generateFiles, joinPathFragments, Tree } from '@nx/devkit';

export function generateWindowMessageMock(tree: Tree): void {
  if (!tree.exists('src/app/testing/window-message.mock.ts')) {
    generateFiles(
      tree,
      joinPathFragments(__dirname, 'files/window-message'),
      '.',
      {}
    );
  }
}
