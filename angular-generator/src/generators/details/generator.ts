import {
  formatFiles,
  generateFiles,
  GeneratorCallback,
  installPackagesTask,
  joinPathFragments,
  names,
  Tree,
} from '@nx/devkit';
import { execSync } from 'child_process';
import * as ora from 'ora';
import { generateWindowMessageMock } from '../shared/window-message-mock';
import { GeneratorProcessor } from '../shared/generator.utils';
import processParams from '../shared/parameters.utils';
import {
  assertFeatureExists,
  assertNgRxProject,
  isStandaloneApp,
} from '../shared/preconditions';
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

  await formatFiles(tree);
  return () => {
    installPackagesTask(tree);
    let cmd = '';
    function log(command: string) {
      console.log('');
      console.log('generate detail ==> ' + command);
    }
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

export default detailsGenerator;

function generateDetailsFiles(
  tree: Tree,
  options: DetailsGeneratorSchema
): void {
  const feature = names(options.featureName);
  const resource = names(options.resource);
  generateFiles(tree, joinPathFragments(__dirname, './files/ngrx'), './', {
    ...options,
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
