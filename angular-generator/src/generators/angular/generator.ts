import { deleteStandaloneOnlyFiles } from './standalone-files';
import { adaptTsConfig } from './tsconfig';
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
import * as ora from 'ora';

import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import {
  configurePreCommit,
  configureQualityChecks,
  configureCi,
  configureMutationTesting,
  parseCiProvider,
  applicationNames,
} from '@onecx/generator-utils';
import { GeneratorProcessor } from '../shared/generator.utils';
import { AngularGeneratorSchema } from './schema';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { addGeneratorDependencies } from './dependencies';
import { addNgRxBaseFiles } from './ngrx-base-files';
import { finishApp } from './finish-app';
import {
  addBaseToPackageJson,
  addScriptsToPackageJson,
  pinEslint,
} from './package-json';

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
  },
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
  options.ci = parseCiProvider(options.ci);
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
    // The files of this generator set up Vitest, with the versions it pins.
    unitTestRunner: UnitTestRunner.None,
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

  if (!options.standalone) deleteStandaloneOnlyFiles(tree);

  addNgRxBaseFiles(tree);

  const generatorProcessor = new GeneratorProcessor();
  generatorProcessor.addStep(new GeneralOpenAPIStep());

  await generatorProcessor.run(tree, options, spinner);

  addBaseToPackageJson(tree, options);
  addScriptsToPackageJson(tree);
  configureQualityChecks(tree, 'angular');
  configurePreCommit(
    tree,
    joinPathFragments(__dirname, '../pre-commit-validation/files-upstream')
  );

  addGeneratorDependencies(tree, options);
  // before the CI, which adds the jobs that run the mutation tests
  configureMutationTesting(tree, 'angular');
  configureCi(tree, { provider: options.ci, framework: 'angular' });

  pinEslint(tree);

  adaptTsConfig(tree, options);
  adaptProjectConfiguration(tree, options);
  adaptAngularPrefixConfig(tree);

  await formatFiles(tree);

  spinner.succeed();

  return () => finishApp(tree, applicationGeneratorCallback, log);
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
      { plugin: '@nx/vitest', options: { testTargetName: 'test' } },
      { plugin: '@nx/eslint/plugin', options: { targetName: 'lint' } },
    ];
    delete json.targetDefaults?.['@nx/eslint:lint'];
    // Later `nx generate` runs of @nx/angular use the same runner as this app.
    json.generators['@nx/angular:application'].unitTestRunner =
      'vitest-analog';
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

function adaptAngularPrefixConfig(tree: Tree) {
  updateJson(tree, 'project.json', (json) => {
    json.prefix = 'app';
    json.targets.test.options.coverage = true;
    return json;
  });
}

export default angularGenerator;
