import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { DeleteGeneratorSchema } from '../schema';
import { ensureRowListGridDataImport } from '../../search/steps/row-list-grid-data-import';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

export class SearchComponentStep
  implements GeneratorStep<DeleteGeneratorSchema>
{
  isApplied(tree: Tree, options: DeleteGeneratorSchema): boolean {
    const { className } = names(options.resource);
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'component.ts'),
      `delete${className}ButtonClicked(`
    );
  }

  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.ts`;

    const find = ['resetSearch'];
    const replaceWith = [
      `
    delete({ id }: RowListGridData) {
      this.store.dispatch(${resourcePropertyName}SearchActions.delete${resourceClassName}ButtonClicked({ id }));
    }

    resetSearch`,
    ];

    safeReplace(
      `Add delete method to ${resourceClassName}SearchComponent`,
      filePath,
      find,
      replaceWith,
      tree
    );
    ensureRowListGridDataImport(tree, filePath);
  }
  getTitle(): string {
    return 'Adapting Search Component';
  }
}
