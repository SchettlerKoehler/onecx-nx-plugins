import {
  generateFiles,
  GeneratorCallback,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import * as ora from 'ora';
import { generateWindowMessageMock } from '../shared/window-message-mock';
import { GeneratorProcessor } from '../shared/generator.utils';
import { finishGeneration } from '../shared/finish-generation';
import processParams from '../shared/parameters.utils';
import {
  assertFeatureExists,
  assertNgRxProject,
  isStandaloneApp,
} from '../shared/preconditions';
import { detectMockApi } from '../shared/test-runner';
import type { DetailsGeneratorSchema } from './schema';
import { PARAMETERS } from './parameters';

import { detailsSteps } from './steps/details.steps';
import { searchPageSteps } from './steps/search-page.steps';

export async function detailsGenerator(
  tree: Tree,
  options: DetailsGeneratorSchema
): Promise<GeneratorCallback> {
  options.standalone ??= isStandaloneApp(tree);
  const parameters = await processParams(PARAMETERS, options);
  Object.assign(options, parameters);

  assertNgRxProject(tree);
  options.resource = names(options.resource).className;
  assertFeatureExists(tree, options.featureName);

  const spinner = ora(`Adding detail to ${options.resource}`).start();

  generateDetailsFiles(tree, options);

  const generatorProcessor = new GeneratorProcessor();
  detailsSteps().forEach((step) => generatorProcessor.addStep(step));

  // Optionally extend search with features to navigate to details (if search was generated beforehand)
  const featureFileName = names(options.featureName).fileName;
  const resourceFileName = names(options.resource).fileName;
  const htmlSearchFilePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.html`;
  if (tree.exists(htmlSearchFilePath)) {
    searchPageSteps().forEach((step) => generatorProcessor.addStep(step));
  }

  await generatorProcessor.run(tree, options, spinner);

  const task = await finishGeneration(tree, {
    label: 'generate detail',
    install: true,
    apigen: true,
  });

  return task;
}

export default detailsGenerator;

function generateDetailsFiles(
  tree: Tree,
  options: DetailsGeneratorSchema
): void {
  const feature = names(options.featureName);
  const resource = names(options.resource);
  generateFiles(tree, joinPathFragments(__dirname, './files/ngrx'), './', {
    ...options,
    mockApi: detectMockApi(tree),
    featureFileName: feature.fileName,
    featurePropertyName: feature.propertyName,
    featureClassName: feature.className,
    featureConstantName: feature.constantName,
    resourceFileName: resource.fileName,
    resourcePropertyName: resource.propertyName,
    resourceClassName: resource.className,
    resourceConstantName: resource.constantName,
    updateRequestPropertyName: names(options.updateRequestName).propertyName,
    updateResponsePropertyName: names(options.updateResponseName).propertyName,
  });
  if (!options.editMode) deleteEditingSpecs(tree, feature, resource);
  if (!options.allowDelete) deleteDeletionSpecs(tree, feature, resource);
  generateWindowMessageMock(tree);
}

function deleteEditingSpecs(
  tree: Tree,
  feature: ReturnType<typeof names>,
  resource: ReturnType<typeof names>
): void {
  const page = `src/app/${feature.fileName}/pages/${resource.fileName}-details/${resource.fileName}-details`;
  tree.delete(`${page}.effects-cancel.spec.ts`);
  tree.delete(`${page}.effects-save.spec.ts`);
}

function deleteDeletionSpecs(
  tree: Tree,
  feature: ReturnType<typeof names>,
  resource: ReturnType<typeof names>
): void {
  const page = `src/app/${feature.fileName}/pages/${resource.fileName}-details/${resource.fileName}-details`;
  tree.delete(`${page}.effects-delete.spec.ts`);
}
