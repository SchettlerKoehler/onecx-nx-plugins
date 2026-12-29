import { Tree } from '@nx/devkit';

/**
 * A new feature module registers `forFeature()`. Only the first page finds it;
 * it gets an empty array the page steps can add their effects to.
 */
export function ensureEffectsArray(tree: Tree, moduleFilePath: string): void {
  const content = tree.read(moduleFilePath, 'utf8');
  if (content === null) return;
  tree.write(
    moduleFilePath,
    content.replace(
      'EffectsModule.forFeature()',
      'EffectsModule.forFeature([])'
    )
  );
}
