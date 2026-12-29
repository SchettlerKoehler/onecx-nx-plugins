import { generateFiles, Tree } from '@nx/devkit';

/**
 * Like `generateFiles`, but refuses to overwrite a file that already exists, so
 * that running a generator a second time cannot discard user code.
 */
export function generateNewFiles(
  tree: Tree,
  templateDirectory: string,
  target: string,
  variables: object
): void {
  const guarded: Tree = Object.create(tree);
  guarded.write = (path, content, options) => {
    if (tree.exists(path)) {
      throw new Error(
        `${path} already exists. Delete it first to generate it again.`
      );
    }
    tree.write(path, content, options);
  };
  generateFiles(guarded, templateDirectory, target, { ...variables });
}
