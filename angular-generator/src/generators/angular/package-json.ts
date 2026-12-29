import { Tree, updateJson } from '@nx/devkit';
import { applicationNames } from '@onecx/generator-utils';
import { AngularGeneratorSchema } from './schema';

export function addBaseToPackageJson(
  tree: Tree,
  options: AngularGeneratorSchema
) {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.name = applicationNames(options).applicationName;
    pkgJson.private = true;
    pkgJson.license = 'Apache-2.0';
    // The npm build script must not shadow the inferred Rspack build target.
    pkgJson.nx = { ...(pkgJson.nx ?? {}), includedScripts: [] };
    return pkgJson;
  });
}

export function addExtensionsToPackageJson(tree: Tree) {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.jestSonar = {
      reportPath: 'reports',
    };
    return pkgJson;
  });
}

export function addScriptsToPackageJson(tree: Tree) {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.scripts = pkgJson.scripts ?? {};
    pkgJson.scripts[
      'apigen'
    ] = `openapi-generator-cli generate -i src/assets/api/openapi-bff.yaml -c apigen.yaml -o src/app/shared/generated -g typescript-angular --type-mappings AnyType=object`;
    pkgJson.scripts['start'] = 'nx serve --host 0.0.0.0';
    pkgJson.scripts['build'] = 'nx build';
    pkgJson.scripts['clean'] =
      'npm cache clean --force && npx clear-npx-cache && rm -rf *.log dist reports .nx .angular .eslintcache ./node_modules/.cache/prettier/.prettier-cache';
    pkgJson.scripts['format'] = 'prettier --write .';
    pkgJson.scripts['lint'] = 'nx lint';
    pkgJson.scripts['lint:fix'] = 'nx lint --fix';
    pkgJson.scripts['sonar:scan'] = 'sonar-scanner';
    pkgJson.scripts['test'] = 'nx test';
    pkgJson.scripts['test:ci'] = 'nx test --watch=false --coverage';
    return pkgJson;
  });
}

/** Nx's dependency helper preserves higher bootstrap versions, including ESLint 10. */
export function pinEslint(tree: Tree): void {
  updateJson(tree, 'package.json', (json) => {
    json.devDependencies.eslint = '^9.28.0';
    json.devDependencies['@eslint/js'] = '^9.8.0';
    return json;
  });
}
