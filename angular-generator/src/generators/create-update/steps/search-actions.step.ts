import { Tree, names } from '@nx/devkit';

import { GeneratorStep } from '../../shared/generator.utils';
import { safeReplace } from '@onecx/generator-utils';
import { CreateUpdateGeneratorSchema } from '../schema';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

export class SearchActionsStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  isApplied(tree: Tree, options: CreateUpdateGeneratorSchema): boolean {
    const action = names(options.resource).fileName.replaceAll('-', ' ');
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'actions.ts'),
      `'Create ${action} button clicked'`
    );
  }

  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const resourceFileName = names(options.resource).fileName;
    const filePath = `src/app/${featureFileName}/pages/${resourceFileName}-search/${resourceFileName}-search.actions.ts`;
    const actionName = names(options.resource).fileName.replaceAll('-', ' ');

    safeReplace(
      `Add ${actionName} event handlers for create, edit, and error scenarios`,
      filePath,
      'events: {',
      `events: {
        'Create ${actionName} button clicked': emptyProps(),
        'Edit ${actionName} button clicked': props<{
          id: number | string;
        }>(),
        'Create ${actionName} cancelled': emptyProps(),
        'Update ${actionName} cancelled': emptyProps(),
        'Create ${actionName} succeeded': emptyProps(),
        'Update ${actionName} succeeded': emptyProps(),
        'Create ${actionName} failed': props<{
          error: string | null;
        }>(),
        'Update ${actionName} failed': props<{
          error: string | null;
        }>(),
      `,
      tree
    );
  }
  getTitle(): string {
    return 'Adapting Search Actions (create/update)';
  }
}
