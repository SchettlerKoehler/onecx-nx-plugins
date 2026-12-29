import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { SearchGeneratorSchema } from '../schema';

export class FeatureStateStep implements GeneratorStep<SearchGeneratorSchema> {
  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureName = options.featureName;
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const filePath = `src/app/${featureFileName}/${featureFileName}.state.ts`;

    const state = `${names(featureName).className}State`;
    // Also matches the suppressed empty interface of earlier generator versions.
    const emptyState = new RegExp(
      `(/\\* eslint-[a-z]+[^*]*\\*/\\s*)*export (type ${state} = Record<never, never>;?|interface ${state} \\{\\s*\\})`
    );

    safeReplace(
      `Injecting search state into ${featureName} feature`,
      filePath,
      [emptyState, /^/],
      [
        `export interface ${state} {\n    search: ${resourceClassName}SearchState;\n  }`,
        `import { ${resourceClassName}SearchState } from './pages/${resourceFileName}-search/${resourceFileName}-search.state';\n`,
      ],
      tree
    );
  }
  getTitle(): string {
    return 'Adapting Feature State';
  }
}
