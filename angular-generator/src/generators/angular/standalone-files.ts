import { Tree } from '@nx/devkit';

const STANDALONE_ONLY_FILES = [
  'app.module.ts',
  'app.module.spec.ts',
  'app.component.html',
  'app.component.scss',
  'app.component.spec.ts',
  'app.component.ts',
];

/** Removes the root module and component that only a standalone app uses. */
export function deleteStandaloneOnlyFiles(tree: Tree): void {
  STANDALONE_ONLY_FILES.forEach((file) => tree.delete(`src/app/${file}`));
}
