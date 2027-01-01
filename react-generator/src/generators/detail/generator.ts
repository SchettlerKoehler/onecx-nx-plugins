import {
  addDependenciesToPackageJson,
  formatFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import { GeneratorProcessor } from '../shared/generator.utils';
import { assertFeatureExists } from '../shared/assert-feature-exists';
import { generateNewFiles } from '../shared/generate-new-files';
import { ensureApiClient } from '../shared/api-client';
import {
  addPostGenerationTools,
  runPostGeneration,
} from '../shared/post-generation';
import { ensureAccelerator } from '../shared/ensure-accelerator';
import { assertReactProject } from '../shared/assert-react-project';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import { ReactFeatureRoutesStep } from './steps/react-feature-routes.step';
import { ReactSearchComponentStep } from './steps/react-search-component.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';

import { DetailsGeneratorSchema } from './schema';

const PARAMETERS: GeneratorParameter<DetailsGeneratorSchema>[] = [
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
    key: 'getResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Get${names(values.resource).className}Response`;
    },
    prompt:
      'Provide a name for the GetResourceResponse (e.g. GetBookResponse): ',
    showInSummary: true,
    showRules: [{ showIf: (values) => values.customizeNamingForAPI }],
  },
  {
    key: 'editMode',
    type: 'boolean',
    required: 'interactive',
    prompt: 'Do you want to have an Edit Mode for this page?',
    showInSummary: true,
    default: false,
  },
  {
    key: 'updateRequestName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Update${names(values.resource).className}Request`;
    },
    prompt: 'Provide a name for the update request (e.g. UpdateBookRequest): ',
    showInSummary: true,
    showRules: [
      { showIf: (values) => values.customizeNamingForAPI && values.editMode },
    ],
  },
  {
    key: 'updateResponseName',
    type: 'text',
    required: 'interactive',
    default: (values) => {
      return `Update${names(values.resource).className}Response`;
    },
    prompt:
      'Provide a name for the update response (e.g. UpdateBookResponse): ',
    showInSummary: true,
    showRules: [
      { showIf: (values) => values.customizeNamingForAPI && values.editMode },
    ],
  },
  {
    key: 'allowDelete',
    type: 'boolean',
    required: 'interactive',
    prompt: 'Do you want to have a Delete Button on this page?',
    showInSummary: true,
    default: false,
  },
  {
    key: 'serviceName',
    type: 'text',
    required: 'never',
    default: (values) =>
      GeneratorProcessor.getServiceName(`${names(values.resource).className}`),
  },
  {
    key: 'standalone',
    type: 'boolean',
    required: 'never',
    default: false,
  },
];

function templateVariablesOf(options: DetailsGeneratorSchema) {
  const featureNames = names(options.featureName);
  const resourceNames = names(options.resource);
  return {
    ...options,
    featureFileName: featureNames.fileName,
    featureClassName: featureNames.className,
    featurePropertyName: featureNames.propertyName,
    featureConstantName: featureNames.constantName,
    resourceFileName: resourceNames.fileName,
    resourceClassName: resourceNames.className,
    resourcePropertyName: resourceNames.propertyName,
    resourceConstantName: resourceNames.constantName,
    updateRequestPropertyName: names(options.updateRequestName).propertyName,
    updateResponsePropertyName: names(options.updateResponseName).propertyName,
  };
}

// Without edit and delete there is no dialog and no state to keep
function removeStateFiles(tree: Tree, feature: string, resource: string) {
  const base = `${resource}-details`;
  const page = `src/pages/${feature}/${base}/${base}`;
  const dialogs = `src/components/${feature}/${feature}-detail/${base}-dialogs`;
  [
    `${page}.store.ts`,
    `${page}.store.test.ts`,
    `${dialogs}.tsx`,
    `${dialogs}.test.tsx`,
  ].forEach((file) => tree.delete(file));
}

export async function detailsGenerator(
  tree: Tree,
  options: DetailsGeneratorSchema
): Promise<GeneratorCallback> {
  const parameters = await processParams(PARAMETERS, options);
  Object.assign(options, parameters);
  assertFeatureExists(tree, options.featureName);
  options.resource = names(options.resource).className;

  const spinner = ora(
    `Adding React details to feature "${options.featureName}"`
  ).start();

  assertReactProject(tree, spinner);

  const directory = '.';
  const featureNames = names(options.featureName);
  const resourceNames = names(options.resource);
  const templateVariables = templateVariablesOf(options);

  generateNewFiles(
    tree,
    joinPathFragments(__dirname, './files/react'),
    `${directory}/`,
    templateVariables
  );
  ensureAccelerator(tree, templateVariables, spinner);

  ensureApiClient(tree);
  if (options.editMode || options.allowDelete) {
    addDependenciesToPackageJson(tree, { zustand: '^5.0.0' }, {});
  } else {
    removeStateFiles(tree, featureNames.fileName, resourceNames.fileName);
  }

  const generatorProcessor = new GeneratorProcessor<DetailsGeneratorSchema>();
  generatorProcessor.addStep(new ReactFeatureRoutesStep());

  // Optionally extend search with features to navigate to details (if search was generated beforehand)
  const searchPageFilePath = `src/pages/${featureNames.fileName}/${resourceNames.fileName}-search/${resourceNames.fileName}-search.page.tsx`;
  if (tree.exists(searchPageFilePath)) {
    generatorProcessor.addStep(new ReactSearchComponentStep());
  }

  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());
  await generatorProcessor.run(tree, options, spinner);

  addPostGenerationTools(tree);
  await formatFiles(tree);
  spinner.succeed('React details generator scaffold is ready.');

  return () => runPostGeneration(tree, 'generate react details');
}

export default detailsGenerator;
