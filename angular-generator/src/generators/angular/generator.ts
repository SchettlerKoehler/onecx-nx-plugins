import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  readProjectConfiguration,
  Tree,
  updateJson,
  updateProjectConfiguration,
} from '@nx/devkit';
import {
  applicationGenerator,
  E2eTestRunner,
  UnitTestRunner,
} from '@nx/angular/generators';
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import * as ora from 'ora';

import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import {
  configurePreCommit,
  configureQualityChecks,
  applicationNames,
  safeReplace,
} from '@onecx/generator-utils';
import { GeneratorProcessor } from '../shared/generator.utils';
import { AngularGeneratorSchema } from './schema';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { addGeneratorDependencies } from './dependencies';

// set default options for the generator
const PARAMETERS: GeneratorParameter<AngularGeneratorSchema>[] = [
  {
    key: 'standalone',
    type: 'boolean',
    required: 'never',
    default: false,
  },
  {
    key: 'chatty',
    type: 'boolean',
    required: 'never',
    default: false,
  }
];

export async function angularGenerator(
  tree: Tree,
  options: AngularGeneratorSchema
): Promise<GeneratorCallback> {
  function log(command: unknown) {
    if (options.chatty) {
      console.log('');
      console.log('generate angular ==> ' + command);
    }
  }
  const parameters = await processParams<AngularGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);
  const appNames = applicationNames(options);

  const spinner = ora('Adding Angular').start();
  const directory = '.';

  const applicationGeneratorCallback = await applicationGenerator(tree, {
    name: appNames.applicationName,
    directory: directory,
    style: 'scss',
    formatter: 'prettier',
    tags: ``,
    routing: false,
    linter: 'eslint',
    unitTestRunner: UnitTestRunner.Jest,
    zoneless: false,
    e2eTestRunner: E2eTestRunner.None,
  });

  tree.delete(`${directory}/src/app/nx-welcome.component.ts`);
  tree.delete(`${directory}/src/app/nx-welcome.ts`);
  tree.delete(`${directory}/src/app/app.config.ts`);
  tree.delete(`${directory}/src/assets/.gitkeep`);
  for (const file of ['app.ts', 'app.html', 'app.scss', 'app.spec.ts']) {
    tree.delete(`${directory}/src/app/${file}`);
  }

  generateFiles(
    tree,
    joinPathFragments(__dirname, './files'),
    `${directory}/`,
    {
      ...options,
      className: names(options.name).className,
      ...appNames,
      fileName: names(options.name).fileName,
      constantName: names(options.name).constantName,
      propertyName: names(options.name).propertyName,
      standalone: options.standalone,
    }
  );
  tree.delete('.eslintrc.json');
  tree.delete('.eslintignore');
  tree.delete('eslint.config.mjs');

  if (!options.standalone) {
    tree.delete(`${directory}/src/app/app.module.ts`);
    tree.delete(`${directory}/src/app/app.component.html`);
    tree.delete(`${directory}/src/app/app.component.scss`);
    tree.delete(`${directory}/src/app/app.component.spec.ts`);
    tree.delete(`${directory}/src/app/app.component.ts`);
  }

  // The remote module template unconditionally imports { reducers, metaReducers }
  // from './app.reducers' and wires StoreModule.forRoot. The ngrx and
  // standalone-ngrx flavors provide these files through their own generateFiles
  // (they delegate to this generator first, so those runs are skipped here);
  // the plain angular flavor would otherwise ship a dangling import.
  for (const file of ['app.reducers.ts', 'app.state.ts']) {
    const target = joinPathFragments(directory, 'src/app', file);
    if (!tree.exists(target)) {
      tree.write(
        target,
        readFileSync(
          joinPathFragments(__dirname, '../ngrx/files/src/app', `${file}.template`),
          'utf8'
        )
      );
    }
  }

  const generatorProcessor = new GeneratorProcessor();
  generatorProcessor.addStep(new GeneralOpenAPIStep());

  generatorProcessor.run(tree, options, spinner);

  addBaseToPackageJson(tree, options);
  addScriptsToPackageJson(tree);
  addExtensionsToPackageJson(tree);
  configureQualityChecks(tree, 'angular');
  configurePreCommit(
    tree,
    joinPathFragments(__dirname, '../pre-commit-validation/files-upstream')
  );

  addGeneratorDependencies(tree, options);

  // Nx's dependency helper preserves higher bootstrap versions, including ESLint 10.
  updateJson(tree, 'package.json', (json) => {
    json.devDependencies.eslint = '^9.28.0';
    json.devDependencies['@eslint/js'] = '^9.8.0';
    return json;
  });

  adaptTsConfig(tree, options);
  adaptProjectConfiguration(tree, options);
  adaptJestConfig(tree);
  adaptAngularPrefixConfig(tree);

  await formatFiles(tree);

  spinner.succeed();

  return async () => {
    await applicationGeneratorCallback();
    let cmd = 'rm -rf .vscode ';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });

    // Replace the generated solution for gitignore and jest testing,
    // because they do not fit the needs of the generated application and
    // would require manual adjustments after generation otherwise.
    cmd = 'mv -f .gitignore.org .gitignore';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    cmd = 'rm -f jest.config.ts jest.config.d.ts jest.config.js.map';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    cmd = 'mv -f jest.config.ts.org jest.config.ts';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    cmd = 'npm run apigen ';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });

    cmd = 'npm run format';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
  };
}

function addBaseToPackageJson(tree: Tree, options: AngularGeneratorSchema) {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.name = applicationNames(options).applicationName;
    pkgJson.private = true;
    pkgJson.license = 'Apache-2.0';
    // The npm build script must not shadow the inferred Rspack build target.
    pkgJson.nx = { ...(pkgJson.nx ?? {}), includedScripts: [] };
    return pkgJson;
  });
}

function addExtensionsToPackageJson(tree: Tree) {
  updateJson(tree, 'package.json', (pkgJson) => {
    pkgJson.jestSonar = {
      reportPath: 'reports',
    };
    return pkgJson;
  });
}

function addScriptsToPackageJson(tree: Tree) {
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
    pkgJson.scripts['test:ci'] =
      'nx test --watch=false --coverage';
    return pkgJson;
  });
}

function adaptTsConfig(tree: Tree, options: AngularGeneratorSchema) {
  const { remoteModuleFileName } = applicationNames(options);
  updateJson(tree, 'tsconfig.spec.json', (json) => {
    json.compilerOptions.moduleResolution = 'bundler';
    return json;
  });
  updateJson(tree, 'tsconfig.app.json', (json) => {
    json.files = Array.from(
      new Set([
        ...(json.files ?? []),
        'src/main.ts',
        `src/app/${remoteModuleFileName}.remote.module.ts`,
        'src/polyfills.ts',
      ])
    );
    json.compilerOptions = {
      ...(json.compilerOptions ?? {}),
      useDefineForClassFields: false,
    };
    return json;
  });

  // The application template pins typescript@~6.0.x, where `baseUrl` is deprecated and
  // hard-fails with TS5101. `baseUrl` is only used to make `src/`-rooted imports
  // resolvable, so drop it and express the same resolution through `paths` (whose
  // targets become workspace-relative once `baseUrl` is gone) plus matching Rspack
  // resolve aliases in rspack.config.js.template. TS path mappings only guide
  // TypeScript; the bundler resolves the actual imports, hence both sides.
  updateJson(tree, 'tsconfig.json', (json) => {
    const compilerOptions = json.compilerOptions ?? {};
    compilerOptions.moduleResolution = 'bundler';
    // OneCX exposes ambient const enums that must be inlined in builds and tests.
    compilerOptions.isolatedModules = false;
    delete compilerOptions.baseUrl;
    compilerOptions.paths = {
      ...(compilerOptions.paths ?? {}),
      src: ['./src'],
      'src/*': ['./src/*'],
    };
    json.compilerOptions = compilerOptions;
    return json;
  });
}

function adaptProjectConfiguration(
  tree: Tree,
  options: AngularGeneratorSchema
) {
  const { applicationName } = applicationNames(options);
  const config = readProjectConfiguration(tree, applicationName);
  const fileName = names(applicationName).fileName;
  const outputPath = `dist/${fileName}`;

  // Nx 24 infers the CLI commands from rspack.config.js instead of using executors.
  config.targets['build'] = {
    outputs: [`{workspaceRoot}/${outputPath}`],
    defaultConfiguration: 'production',
    configurations: {
      development: { args: ['--node-env=development'] },
      production: { args: ['--node-env=production'] },
    },
  };
  config.targets['serve'] = {
    defaultConfiguration: 'development',
    configurations: {
      development: { args: ['--node-env=development'] },
      production: { args: ['--node-env=production'] },
    },
  };
  config.targets['test'] = { options: { coverage: true } };
  config.targets['lint'] = {};
  if (config.targets['serve-static']?.options) {
    config.targets['serve-static'].options.staticFilePath = outputPath;
  }
  updateJson(tree, 'nx.json', (json) => {
    json.plugins = [
      ...(json.plugins ?? []),
      {
        plugin: '@nx/rspack/plugin',
        options: {
          buildTargetName: 'build',
          serveTargetName: 'serve',
          previewTargetName: 'preview',
          serveStaticTargetName: 'serve-static',
        },
      },
      { plugin: '@nx/jest/plugin', options: { targetName: 'test' } },
      { plugin: '@nx/eslint/plugin', options: { targetName: 'lint' } },
    ];
    delete json.targetDefaults?.['@nx/jest:jest'];
    delete json.targetDefaults?.['@nx/eslint:lint'];
    // The generated tests are CommonJS (jest-preset-angular/setup-env/zone), but an
    // inherited NODE_OPTIONS with --experimental-vm-modules (e.g. exported by a CI
    // pipeline or an outer Nx workspace that runs ESM-jest projects) makes jest-resolve
    // treat @angular/core's .mjs entry as ESM and refuse require(), failing every
    // suite with "Must use import to load ES Module". Clearing NODE_OPTIONS for the
    // test target makes the run immune to that inherited flag.
    json.targetDefaults = json.targetDefaults ?? {};
    json.targetDefaults.test = {
      ...(json.targetDefaults.test ?? {}),
      options: {
        ...(json.targetDefaults.test?.options ?? {}),
        env: {
          ...(json.targetDefaults.test?.options?.env ?? {}),
          NODE_OPTIONS: '',
        },
      },
    };
    return json;
  });

  // The i18n extraction runs through a full application build (not the Rspack build,
  // which only tree-shakes the remote entry). Angular 22 deprecated the webpack-based
  // @angular-devkit/build-angular builders, and that webpack builder is strict about the
  // type-only "@angular/core" / "@angular/common/http" imports (ModuleWithProviders,
  // HttpEvent) the OpenAPI codegen emits — those symbols exist only in the .d.ts types on
  // Angular 22, not in the runtime bundle, so webpack's "export not found" check fails the
  // build. The esbuild-based @angular/build:application strips type-only imports the way
  // the main Rspack build already does, so extract-i18n succeeds.
  config.targets['build-i18n'] = {
    executor: '@angular/build:application',
    options: {
      outputPath: `dist/${fileName}-i18n`,
      index: './src/index.html',
      browser: './src/main.ts',
      polyfills: ['./src/polyfills.ts'],
      tsConfig: './tsconfig.app.json',
      inlineStyleLanguage: 'scss',
      stylePreprocessorOptions: { includePaths: ['node_modules'] },
      assets: [
        'src/favicon.ico',
        'src/assets',
        {
          glob: '**/*',
          input: './node_modules/@onecx/angular-accelerator/assets/',
          output: '/onecx-angular-accelerator/assets/',
        },
        {
          glob: '**/*',
          input: './node_modules/@onecx/angular-utils/assets/',
          output: '/onecx-angular-utils/assets/',
        },
      ],
      styles: [
        { input: 'src/styles.scss', bundleName: 'styles', inject: true },
      ],
      scripts: [
        'node_modules/@webcomponents/webcomponentsjs/webcomponents-bundle.js',
      ],
    },
  };
  config.targets['extract-i18n'] = {
    executor: '@angular/build:extract-i18n',
    options: { buildTarget: `${applicationName}:build-i18n` },
  };
  updateProjectConfiguration(tree, applicationName, config);
}

function adaptJestConfig(tree: Tree) {
  const filePath = 'jest.config.ts';
  if (tree.exists('jest.config.cts')) {
    tree.rename('jest.config.cts', filePath);
  }
  safeReplace(
    'Adapt transformIgnorePatterns in Jest Config',
    filePath,
    /transformIgnorePatterns: .+?,/,
    `transformIgnorePatterns: ['node_modules/(?!@ngrx|(?!deck.gl)|d3-scale|(?!.*\\\\.mjs$))'],
    moduleNameMapper: {
    // Runtime counterpart of the \`src\`/\`src/*\` tsconfig paths for \`src/\`-rooted
    // imports (tsconfig paths only guide TypeScript, jest resolves the modules).
    '^src/(.*)$$': '<rootDir>/src/$$1',
  },`,
    tree
  );
}

function adaptAngularPrefixConfig(tree: Tree) {
  if (tree.exists('.eslintrc.json')) {
    updateJson(tree, '.eslintrc.json', (json) => {
      const override = json['overrides'].find(
        (o) => !!o.rules['@angular-eslint/directive-selector']
      );
      override.rules['@angular-eslint/directive-selector'][1].prefix = 'app';
      override.rules['@angular-eslint/component-selector'][1].prefix = 'app';
      return json;
    });
  }
  updateJson(tree, 'project.json', (json) => {
    json.prefix = 'app';
    json.targets.test.options.coverage = true;
    return json;
  });
}

export default angularGenerator;
