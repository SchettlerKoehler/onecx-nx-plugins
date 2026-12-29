import {
  GeneratorCallback,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';

import { skipWhenApplied } from '../shared/already-generated';
import { GeneratorProcessor } from '../shared/generator.utils';
import { finishGeneration } from '../shared/finish-generation';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import {
  assertFeatureExists,
  assertNgRxProject,
  assertSearchPage,
  isStandaloneApp,
} from '../shared/preconditions';
import type { DeleteGeneratorSchema } from './schema';
import { FeatureModuleStep } from './steps/feature-module.step';
import { GeneralOpenAPIStep } from './steps/general-openapi.step';
import { GeneralTranslationsStep } from './steps/general-translations.step';
import { SearchActionsStep } from './steps/search-actions.step';
import { SearchComponentStep } from './steps/search-component.step';
import { SearchEffectsStep } from './steps/search-effects.step';
import { SearchEffectsSpecStep } from './steps/search-effects.spec.step';
import { SearchHTMLStep } from './steps/search-html.step';
import { SearchTestsStep } from './steps/search-tests.step';

const PARAMETERS: GeneratorParameter<DeleteGeneratorSchema>[] = [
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
    key: 'serviceName',
    type: 'text',
    required: 'never',
    default: (values) =>
      GeneratorProcessor.getServiceName(`${names(values.resource).className}`),
  },
];

export async function deleteGenerator(
  tree: Tree,
  options: DeleteGeneratorSchema
): Promise<GeneratorCallback> {
  options.standalone ??= isStandaloneApp(tree);
  const parameters = await processParams<DeleteGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);

  assertNgRxProject(tree);
  options.resource = names(options.resource).className;
  assertFeatureExists(tree, options.featureName);
  assertSearchPage(tree, options);

  const spinner = ora(`Adding delete to ${options.resource}`).start();

  const generatorProcessor = new GeneratorProcessor();

  generatorProcessor.addStep(new FeatureModuleStep());
  generatorProcessor.addStep(skipWhenApplied(new SearchActionsStep()));
  generatorProcessor.addStep(skipWhenApplied(new SearchComponentStep()));
  generatorProcessor.addStep(skipWhenApplied(new SearchEffectsStep()));
  generatorProcessor.addStep(new SearchEffectsSpecStep());
  generatorProcessor.addStep(skipWhenApplied(new SearchHTMLStep()));
  generatorProcessor.addStep(new SearchTestsStep());

  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralOpenAPIStep());

  await generatorProcessor.run(tree, options, spinner);

  const task = await finishGeneration(tree, {
    label: 'generate delete',
    install: true,
    apigen: true,
  });

  spinner.succeed();
  return task;
}

export default deleteGenerator;
