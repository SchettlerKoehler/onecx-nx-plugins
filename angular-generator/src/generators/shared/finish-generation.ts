import { formatFiles, GeneratorCallback, Tree } from '@nx/devkit';
import { execSync } from 'child_process';

import { installPackages } from './install.utils';
import { organizeChangedImports } from './organize-imports';

export interface TaskOptions {
  /** Prefix of the logged commands, for example `generate search`. */
  label: string;
  /** Install first: the generator added dependencies. */
  install: boolean;
  /** Regenerate the API client: the generator changed the contract. */
  apigen: boolean;
}

/**
 * Tidies the changed files on the virtual tree and returns the task that runs
 * once they are on disk.
 */
export async function finishGeneration(
  tree: Tree,
  options: TaskOptions
): Promise<GeneratorCallback> {
  organizeChangedImports(tree);
  await formatFiles(tree);
  return () => {
    if (options.install) installPackages(tree);
    if (options.apigen) run(tree, options.label, 'npm run apigen');
    // Prettier runs again because the installed version may differ.
    run(tree, options.label, `npx prettier --write ${changedFiles(tree)}`);
  };
}

function changedFiles(tree: Tree): string {
  return tree
    .listChanges()
    .filter((c) => c.type !== 'DELETE' && c.path.endsWith('.ts'))
    .map((c) => c.path)
    .join(' ');
}

function run(tree: Tree, label: string, command: string): void {
  console.log(`\n${label} ==> ${command}`);
  execSync(command, { cwd: tree.root, stdio: 'inherit' });
}
