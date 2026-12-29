import {
  readProjectConfiguration,
  removeDependenciesFromPackageJson,
  Tree,
  updateProjectConfiguration,
} from '@nx/devkit';

/**
 * Adapts what the Nx application generator writes: the app has its own
 * `vite.config.ts` and `eslint.config.js`, and needs more than the targets
 * inferred from them.
 */
export function adaptNxApplication(tree: Tree, projectName: string): void {
  tree.delete('vite.config.mts');
  tree.delete('eslint.config.mjs');
  removeDependenciesFromPackageJson(tree, [], ['vite-tsconfig-paths']);
  configureTargets(tree, projectName);
}

/**
 * Nx infers no `typecheck` target for a project in the workspace root, and
 * `vite build` does not check types.
 */
function configureTargets(tree: Tree, projectName: string): void {
  const config = readProjectConfiguration(tree, projectName);
  config.targets = {
    ...config.targets,
    typecheck: {
      executor: 'nx:run-commands',
      cache: true,
      inputs: ['default', '^default'],
      options: { command: 'tsc --noEmit -p tsconfig.app.json', cwd: '.' },
    },
    build: { dependsOn: ['^build', 'typecheck'] },
    // hot reload for `npm start` only; `vite.config.ts` turns it off otherwise
    serve: { options: { env: { ONECX_HMR: 'true' } } },
  };
  updateProjectConfiguration(tree, projectName, config);
}
