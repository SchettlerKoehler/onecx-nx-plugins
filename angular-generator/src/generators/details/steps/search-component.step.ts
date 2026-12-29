import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { SearchGeneratorSchema } from '../../search/schema';
import { safeReplace } from '@onecx/generator-utils';
import { ensureRowListGridDataImport } from '../../search/steps/row-list-grid-data-import';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

export class SearchComponentStep
  implements GeneratorStep<SearchGeneratorSchema>
{
  isApplied(tree: Tree, options: SearchGeneratorSchema): boolean {
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'component.ts'),
      'detailsButtonClicked('
    );
  }

  process(tree: Tree, options: SearchGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.ts`;

    const find = ['resetSearch'];
    const replaceWith = [
      `
    details({id}: RowListGridData) {
      this.store.dispatch(${resourcePropertyName}SearchActions.detailsButtonClicked({id}));
    }

    resetSearch`,
    ];

    safeReplace(
      `Add details method to ${resourceClassName}SearchComponent`,
      filePath,
      find,
      replaceWith,
      tree
    );
    ensureRowListGridDataImport(tree, filePath);
  }
  getTitle(): string {
    return 'Adapting Search Component (details)';
  }
}
