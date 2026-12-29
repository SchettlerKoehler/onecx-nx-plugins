import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { DeleteGeneratorSchema } from '../schema';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

export class SearchActionsStep implements GeneratorStep<DeleteGeneratorSchema> {
  isApplied(tree: Tree, options: DeleteGeneratorSchema): boolean {
    const action = names(options.resource).fileName.replaceAll('-', ' ');
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'actions.ts'),
      `'Delete ${action} button clicked'`
    );
  }

  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const resourcePropertyName = names(options.resource).propertyName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.actions.ts`;
    const actionName = resourceFileName.replaceAll('-', ' ');

    safeReplace(
      `Add delete button events to ${resourcePropertyName}SearchActions`,
      filePath,
      'events: {',
      `events: {
      'Delete ${actionName} button clicked': props<{ id: number | string; }>(),
      'Delete ${actionName} cancelled': emptyProps(),
      'Delete ${actionName} succeeded': emptyProps(),
      'Delete ${actionName} failed': props<{ error: string | null; }>(),
    `,
      tree
    );
  }
  getTitle(): string {
    return 'Adapting Search Actions (delete)';
  }
}
