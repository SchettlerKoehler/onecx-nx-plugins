import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { addFeatureStateMember } from '../../shared/feature-state';
import { SearchGeneratorSchema } from '../schema';

export class FeatureStateStep implements GeneratorStep<SearchGeneratorSchema> {
  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureName = options.featureName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    addFeatureStateMember(tree, {
      featureName,
      member: `search: ${resourceClassName}SearchState;`,
      importLine: `import { ${resourceClassName}SearchState } from './pages/${resourceFileName}-search/${resourceFileName}-search.state';`,
    });
  }
  getTitle(): string {
    return 'Adapting Feature State';
  }
}
