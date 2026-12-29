import {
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
import {
  addPostGenerationTools,
  runPostGeneration,
} from '../shared/post-generation';
import { ensureAccelerator } from '../shared/ensure-accelerator';
import { assertReactProject } from '../shared/assert-react-project';
import processParams, { GeneratorParameter } from '../shared/parameters.utils';
import { GeneralTranslationsStep } from './steps/general-translations.step';
import { ReactFeaturePageRegistrationStep } from './steps/react-feature-page-registration.step';
import { ReactFeatureRoutesStep } from './steps/react-feature-routes.step';

import { ReactPageGeneratorSchema } from './schema';
import { GeneralPermissionsStep } from './steps/general-permissions.step';

const PARAMETERS: GeneratorParameter<ReactPageGeneratorSchema>[] = [
  {
    key: 'pageName',
    type: 'text',
    required: 'always',
    default: 'Page',
    prompt: 'Provide a name for the page (e.g. "Book" for BookPage): ',
    showInSummary: true,
  },
  {
    key: 'pageTitle',
    type: 'text',
    required: 'always',
    default: 'Page Title',
    prompt: 'Provide a title for the page: ',
    showInSummary: true,
  },
  {
    key: 'standalone',
    type: 'boolean',
    required: 'never',
    default: false,
  },
];

export async function pageGenerator(
  tree: Tree,
  options: ReactPageGeneratorSchema
): Promise<GeneratorCallback> {
  const parameters = await processParams<ReactPageGeneratorSchema>(
    PARAMETERS,
    options
  );
  Object.assign(options, parameters);
  assertFeatureExists(tree, options.featureName);

  const spinner = ora(
    `Adding React page to feature "${options.featureName}"`
  ).start();

  assertReactProject(tree, spinner);

  const directory = '.';
  const featureNames = names(options.featureName);
  const pageNames = names(options.pageName);

  const templateVariables = {
    ...options,
    featureFileName: featureNames.fileName,
    featureClassName: featureNames.className,
    featurePropertyName: featureNames.propertyName,
    featureConstantName: featureNames.constantName,
    pageFileName: pageNames.fileName,
    pageClassName: pageNames.className,
    pagePropertyName: pageNames.propertyName,
    pageConstantName: pageNames.constantName,
    pageName: options.pageName,
    pageTitle: options.pageTitle,
    standalone: options.standalone,
  };

  generateNewFiles(
    tree,
    joinPathFragments(__dirname, './files/react/src/pages'),
    `${directory}/src/pages`,
    templateVariables
  );

  ensureAccelerator(tree, templateVariables, spinner);

  const generatorProcessor = new GeneratorProcessor<ReactPageGeneratorSchema>();
  generatorProcessor.addStep(new ReactFeaturePageRegistrationStep());
  generatorProcessor.addStep(new ReactFeatureRoutesStep());
  generatorProcessor.addStep(new GeneralTranslationsStep());
  generatorProcessor.addStep(new GeneralPermissionsStep());
  await generatorProcessor.run(tree, options, spinner);

  addPostGenerationTools(tree);
  await formatFiles(tree);
  spinner.succeed('React page generator scaffold is ready.');

  return () => runPostGeneration(tree, 'generate react page');
}

export default pageGenerator;
