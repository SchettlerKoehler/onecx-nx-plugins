import { names, Tree } from '@nx/devkit';

export function assertFeatureExists(tree: Tree, featureName: string): void {
  const { fileName } = names(featureName);
  if (!tree.exists(`src/pages/${fileName}/index.tsx`)) {
    throw new Error(
      `Feature "${featureName}" does not exist. Run "nx g @onecx/react-generator:react-feature ${fileName}" first.`
    );
  }
}
