import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  installPackagesTask,
  joinPathFragments,
  names,
  readJson,
  Tree,
} from '@nx/devkit';
import { execSync } from 'child_process';
import * as ora from 'ora';

import { SearchActionsStep } from '../details/steps/search-actions.step';
import { SearchComponentStep } from '../details/steps/search-component.step';
import { SearchEffectsStep } from '../details/steps/search-effects.step';
import { SearchHTMLStep } from '../details/steps/search-html.step';
import { SearchComponentTestsStep } from '../details/steps/search-component-spec.step';

import type { SearchGeneratorSchema } from './schema';
import { AppModuleStep } from './steps/app-module.step';
import { AppReducerStep } from './steps/app-reducer.step';
import { FeatureModuleStep } from './steps/feature-module.step';
import { FeatureReducerStep } from './steps/feature-reducer.step';
import { FeatureRoutesStep } from './steps/feature-routes.step';
import { FeatureStateStep } from './steps/feature-state.step';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { GeneralPermissionsStep } from './steps/general-permissions.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';

import { GeneratorProcessor } from '../shared/generator.utils';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import { ValidateFeatureModuleStep } from '../shared/steps/validate-feature-module.step';
import { toPascalCase } from '../shared/naming.utils';
import { generateWindowMessageMock } from '../shared/window-message-mock';

const PARAMETERS: GeneratorParameter<SearchGeneratorSchema>[] = [
  {
    key: 'customizeNamingForAPI',
    type: 'boolean',
    required: 'interactive',
    default: false,
    prompt: 'Do you want to customize the names for the generated API?',
  },
  {
    key: 'resource',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `${names(values.featureName).className}`;
    },
    prompt: 'Provide a name for the Resource (e.g. Book): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'searchRequestName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Search${names(values.resource).className}Request`;
    },
    prompt: 'Provide a name for the Search Request (e.g. SearchBookRequest): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'searchResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Search${names(values.resource).className}Response`;
    },
    prompt:
      'Provide a name for the Search Response (e.g. SearchBookResponse): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'serviceName',
    type: 'text',
    required: 'never',
    default: (values) => GeneratorProcessor.getServiceName(`${names(values.resource).className}`),
  },
  {
    key: 'standalone',
    type: 'boolean',
    required: 'never',
    default: false,
  },
];

function generateSearchFiles(
  tree: Tree,
  options: SearchGeneratorSchema,
  context: { workspaceName: string; apiModelPascal: string; apiModelPlural: string }
): void {
  const feature = names(options.featureName);
  const resource = names(options.resource);
  generateFiles(tree, joinPathFragments(__dirname, './files/ngrx'), './', {
    ...options,
    ...context,
    featureFileName: feature.fileName,
    featurePropertyName: feature.propertyName,
    featureClassName: feature.className,
    featureConstantName: feature.constantName,
    resourceClassName: resource.className,
    resourceConstantName: resource.constantName,
    resourceFileName: resource.fileName,
    resourcePropertyName: resource.propertyName,
  });
  generateWindowMessageMock(tree);
}

export async function searchGenerator(
  tree: Tree,
  options: SearchGeneratorSchema
): Promise<GeneratorCallback> {
  const parameters = await processParams<SearchGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);

  const spinner = ora(`Adding search to feature "${options.featureName}"`).start();

  const featureNames = names(options.featureName);
  const rawResource = (options.resource || featureNames.className).trim();

  const apiModelPascal = toPascalCase(rawResource);
  const apiModelPlural = apiModelPascal.endsWith('s')
    ? apiModelPascal
    : apiModelPascal + 's';

  const isNgRx = !!Object.keys(
    readJson(tree, 'package.json').dependencies
  ).find((k) => k.includes('@ngrx/'));
  if (!isNgRx) {
    spinner.fail('Currently only NgRx projects are supported.');
    throw new Error('Currently only NgRx projects are supported.');
  }

  const validator = await GeneratorProcessor.runBatch(
    tree,
    options,
    [new ValidateFeatureModuleStep()],
    spinner,
    true
  );
  if (validator.hasStoppedExecution()) {
    return () => {
      // Intentionally left blank
    };
  }

  // get workspace name to be used for unique ids in UI elements
  const projectConfig = tree.read('project.json');
  let workspaceName = '';
  if (projectConfig) {
    const projectJson = JSON.parse(projectConfig.toString());
    workspaceName = projectJson.name; // or the relevant property
  }

  generateSearchFiles(tree, options, { workspaceName, apiModelPascal, apiModelPlural });

  const generatorProcessor = new GeneratorProcessor();
  if(options.standalone){
    generatorProcessor.addStep(new AppModuleStep());
  }
  generatorProcessor.addStep(new AppReducerStep());
  generatorProcessor.addStep(new FeatureModuleStep());
  generatorProcessor.addStep(new FeatureRoutesStep());
  generatorProcessor.addStep(new FeatureStateStep());
  generatorProcessor.addStep(new FeatureReducerStep());
  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());
  generatorProcessor.addStep(new GeneralPermissionsStep());

  // Optionally extend search with features to navigate to details (if details were generated beforehand)
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const htmlDetailsFilePath = `src/app/${featureFileName}/pages/${resourceFileName}-details/${resourceFileName}-details.component.html`;

  if (tree.exists(htmlDetailsFilePath)) {
    generatorProcessor.addStep(new SearchHTMLStep());
    generatorProcessor.addStep(new SearchComponentStep());
    generatorProcessor.addStep(new SearchActionsStep());
    generatorProcessor.addStep(new SearchEffectsStep());
    generatorProcessor.addStep(new SearchComponentTestsStep());
  }

  generatorProcessor.run(tree, options, spinner);

  await formatFiles(tree);

  spinner.succeed();

  return () => {
    let cmd = '';
    function log(command: string) {
      console.log('');
      console.log('generate search ==> ' + command);
    }
    installPackagesTask(tree);
    cmd = 'npm run apigen ';
    log(cmd);
    execSync(cmd, { cwd: tree.root, stdio: 'inherit' });
    const files = tree
      .listChanges()
      .map((c) => c.path)
      .filter((p) => p.endsWith('.ts'))
      .join(' ');
    cmd = 'npx --yes organize-imports-cli ';
    log(cmd);
    execSync(cmd + files, { cwd: tree.root, stdio: 'inherit' });
    cmd = 'npx prettier --write ';
    log(cmd);
    execSync(cmd + files, { cwd: tree.root, stdio: 'inherit' });
  };
}

export default searchGenerator;
