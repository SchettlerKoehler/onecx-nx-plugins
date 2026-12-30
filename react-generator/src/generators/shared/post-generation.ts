import {
  addDependenciesToPackageJson,
  installPackagesTask,
  Tree,
} from '@nx/devkit';
import { execSync } from 'child_process';

import { BFF_CONTRACT } from './openapi/bff-contract';

/** Pins the tools that `runPostGeneration` calls in the application. */
export function addPostGenerationTools(tree: Tree): void {
  addDependenciesToPackageJson(tree, {}, { 'organize-imports-cli': '1.0.3' });
}

function run(tree: Tree, label: string, command: string): void {
  console.log(`\n${label} ==> ${command}`);
  execSync(command, { cwd: tree.root, stdio: 'inherit' });
}

/** Organizes the imports and formats those of the files that are TypeScript. */
export function formatSources(
  tree: Tree,
  label: string,
  paths: string[]
): void {
  const files = paths.filter((path) => /\.tsx?$/.test(path)).join(' ');
  if (files) {
    run(tree, label, `npx --no -- organize-imports-cli ${files}`);
    run(tree, label, `npx --no -- prettier --write ${files}`);
  }
}

/**
 * Installs new packages, regenerates the API client if the contract changed and
 * formats the changed sources. Call it from the callback of a generator.
 */
export function runPostGeneration(tree: Tree, label: string): void {
  installPackagesTask(tree);

  const changed = tree.listChanges().map((change) => change.path);
  if (
    changed.includes(BFF_CONTRACT) ||
    !tree.exists('src/api/generated/api.ts')
  ) {
    run(tree, label, 'npm run apigen');
  }

  formatSources(tree, label, changed);
}
