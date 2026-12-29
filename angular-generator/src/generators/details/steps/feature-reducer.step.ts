import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { DetailsGeneratorSchema } from '../schema';
import {
  featureFile,
  isAlreadyGenerated,
} from '../../shared/already-generated';

export class FeatureReducerStep
  implements GeneratorStep<DetailsGeneratorSchema>
{
  isApplied(tree: Tree, options: DetailsGeneratorSchema): boolean {
    const { propertyName } = names(options.resource);
    return isAlreadyGenerated(
      tree,
      featureFile(options.featureName, 'reducers.ts'),
      `details: ${propertyName}DetailsReducer`
    );
  }

  process(tree: Tree, options: DetailsGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/${featureFileName}.reducers.ts`;

    const find = [/^/, '>({'];
    const replaceWith = [
      `import { ${resourcePropertyName}DetailsReducer } from './pages/${resourceFileName}-details/${resourceFileName}-details.reducers';`,
      `>({
    details: ${resourcePropertyName}DetailsReducer,`,
    ];
    safeReplace(
      `Adapt ${resourcePropertyName}Reducer with details reducer setup`,
      filePath,
      find,
      replaceWith,
      tree
    );
  }
  getTitle(): string {
    return 'Adapting Feature Reducer';
  }
}
