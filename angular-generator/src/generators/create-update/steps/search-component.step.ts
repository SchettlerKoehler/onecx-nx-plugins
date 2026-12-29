import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { CreateUpdateGeneratorSchema } from '../schema';
import { ensureRowListGridDataImport } from '../../search/steps/row-list-grid-data-import';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

export class SearchComponentStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  isApplied(tree: Tree, options: CreateUpdateGeneratorSchema): boolean {
    const { className } = names(options.resource);
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'component.ts'),
      `create${className}ButtonClicked()`
    );
  }

  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourceClassName = names(options.resource).className;
    const resourceConstantName = names(options.resource).constantName;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.component.ts`;

    const find = ['const actions: Action[] = [', 'resetSearch'];
    const replaceWith = [
      `const actions: Action[] = [
      {
       labelKey: '${resourceConstantName}_CREATE_UPDATE.ACTION.CREATE',
       icon: OpenngIcons.PLUS,
       show: 'always',
       actionCallback: () => this.create(),
      },`,
      `
      create() {
        this.store.dispatch(${resourcePropertyName}SearchActions.create${resourceClassName}ButtonClicked());
      }

      edit({ id }: RowListGridData) {
        this.store.dispatch(${resourcePropertyName}SearchActions.edit${resourceClassName}ButtonClicked({ id }));
      }

      resetSearch`,
    ];
    safeReplace(
      `Modify ${resourceClassName}SearchComponent to implement create and edit actions, extend the actions array with a new create button, and update import statements to include RowListGridData`,
      filePath,
      find,
      replaceWith,
      tree
    );
    ensureRowListGridDataImport(tree, filePath);
  }
  getTitle(): string {
    return 'Adapting Search Component (create/update)';
  }
}
