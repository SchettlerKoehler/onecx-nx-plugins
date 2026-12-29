import { Tree, names } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { ensureEffectsArray } from '../../shared/empty-effects.utils';
import { safeReplace } from '@onecx/generator-utils';
import { ensurePortalDialogProvider } from '../../shared/portal-dialog-provider.utils';
import { DetailsGeneratorSchema } from '../schema';
import { isAlreadyGenerated } from '../../shared/already-generated';

function addComponents(
  tree: Tree,
  options: DetailsGeneratorSchema,
  moduleFilePath: string
): void {
  const resourceClassName = names(options.resource).className;
  const marker = `import { ${resourceClassName}DetailsEffects }`;
  if (isAlreadyGenerated(tree, moduleFilePath, marker)) return;

  const { find, replaceWith } = componentReplacements(options.resource);
  ensureEffectsArray(tree, moduleFilePath);
  safeReplace(
    `Enhance ${
      names(options.featureName).className
    }Module with details component and effects`,
    moduleFilePath,
    find,
    replaceWith,
    tree
  );
}

function componentReplacements(resource: string) {
  const { className, fileName } = names(resource);
  const page = `./pages/${fileName}-details/${fileName}-details`;
  return {
    find: ['EffectsModule.forFeature([', `from '@ngrx/effects'`, `imports: [`],
    replaceWith: [
      `EffectsModule.forFeature([${className}DetailsEffects,`,
      `from '@ngrx/effects';
  import { ${className}DetailsEffects } from '${page}.effects';
  import { ${className}DetailsComponent } from '${page}.component';`,
      `imports: [
      ${className}DetailsComponent,`,
    ],
  };
}

export class FeatureModuleStep
  implements GeneratorStep<DetailsGeneratorSchema>
{
  process(tree: Tree, options: DetailsGeneratorSchema): void {
    const featureFileName = names(options.featureName).fileName;
    const moduleFilePath = `src/app/${featureFileName}/${featureFileName}.module.ts`;
    addComponents(tree, options, moduleFilePath);

    if (options.editMode || options.allowDelete) {
      ensurePortalDialogProvider(tree, moduleFilePath);
    }
  }
  getTitle(): string {
    return 'Adapting Feature Module';
  }
}
