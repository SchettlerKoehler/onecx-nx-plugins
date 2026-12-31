import { GeneratorCallback, Tree } from '@nx/devkit';
import { printGenerationReport } from '@onecx/generator-utils';
import { parseSpec, readSpecFile } from '@onecx/generator-utils/src/lib/spec';
import { resolve } from 'path';

import { runPostGeneration } from '../shared/post-generation';
import type { FromSpecGeneratorSchema } from './schema';
import { writeFeatures } from './write-features';

/** Adds the features and pages of a spec file to an existing app. */
export async function fromSpecGenerator(
  tree: Tree,
  { file }: FromSpecGeneratorSchema
): Promise<GeneratorCallback> {
  const content = readSpecFile(resolve(tree.root, file));
  const { features } = parseSpec(content, file, {
    mode: 'existing-app',
    family: 'react',
    workspace: tree,
  });

  await writeFeatures(tree, features);

  if (tree.listChanges().length === 0) {
    return () => console.log('Nothing to add: the app has all of the spec.');
  }
  return () => {
    runPostGeneration(tree, 'generate from spec');
    printGenerationReport(tree);
  };
}

export default fromSpecGenerator;
