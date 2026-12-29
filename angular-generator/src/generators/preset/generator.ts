import { Tree } from '@nx/devkit';
import { PresetGeneratorSchema } from './schema';
import angularGenerator from '../angular/generator';
import ngrxGenerator from '../ngrx/generator';
import standaloneNgRxGenerator from '../standalone/ngrx/generator';
import { discardNpmInstallation } from './discard-npm-installation';

export async function presetGenerator(
  tree: Tree,
  options: PresetGeneratorSchema
) {
  const generators = {
    angular: angularGenerator,
    ngrx: ngrxGenerator,
    'standalone-ngrx': standaloneNgRxGenerator
  };

  if (!generators[options.flavor]) {
    throw 'Unknown flavor: ' + options.flavor;
  }
  const generatorCallback = await generators[options.flavor](tree, options);
  return async () => {
    discardNpmInstallation(tree.root);
    await generatorCallback();
  }
}

export default presetGenerator;
