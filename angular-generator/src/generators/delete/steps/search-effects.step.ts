import { Tree, names } from '@nx/devkit';
import * as ts from 'typescript';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import {
  missingSearchEffectsImports,
  suppliedSymbols,
} from '../../shared/search-effects-imports';
import { DeleteGeneratorSchema } from '../schema';
import {
  isAlreadyGenerated,
  searchPageFile,
} from '../../shared/already-generated';

const iconsModule = '@openng/optimus-ui/api';

/** Module specifiers the generated API barrel is imported under in effects files. */
const generatedModules = [
  'src/app/shared/generated',
  '../../../shared/generated',
  '../../../../shared/generated',
];

interface SearchEffectsContext {
  featureFileName: string;
  resourceFileName: string;
  resourceClassName: string;
  resourcePropertyName: string;
  resourceConstantName: string;
  resourceName: string;
}

const deleteEffects = `
      refreshSearchAfterDelete$ = createEffect(() => {
        return this.actions$.pipe(
          ofType(
            {{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded,
          ),
          concatLatestFrom(() => this.store.select({{resourcePropertyName}}SearchSelectors.selectCriteria)),
          switchMap(([, searchCriteria]) => this.performSearch(searchCriteria))
        );
      });

      deleteButtonClicked$ = createEffect(() => {
      return this.actions$.pipe(
        ofType({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}ButtonClicked),
        concatLatestFrom(() =>
          this.store.select({{resourcePropertyName}}SearchSelectors.selectResults)
        ),
        map(([action, results]) => {
          return results.find((item) => item.id == action.id);
        }),
        mergeMap((itemToDelete) => this.confirmDelete(itemToDelete)),
        switchMap(([dialogResult, itemToDelete]) => {
          if (!dialogResult || dialogResult.button == 'secondary') {
            return of({{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Cancelled());
          }
          if (!itemToDelete) {
            throw new Error('Item to delete not found!');
          }
          return this.delete{{resourceClassName}}(itemToDelete);
        })
      );
    });

    private confirmDelete(itemToDelete: {{resourceName}} | undefined) {
      return this.portalDialogService.openDialog<unknown>(
            '{{resourceConstantName}}_DELETE.HEADER',
            '{{resourceConstantName}}_DELETE.MESSAGE',
            {
              key: '{{resourceConstantName}}_DELETE.CONFIRM',
              icon: OpenngIcons.CHECK,
            },
            {
              key: '{{resourceConstantName}}_DELETE.CANCEL',
              icon: OpenngIcons.TIMES,
            }
          )
          .pipe(
            filter((state): state is DialogState<unknown> => state !== null),
            map(
              (state): [DialogState<unknown>, {{resourceName}} | undefined] => {
                return [state, itemToDelete];
              }
            )
          );
    }

    private delete{{resourceClassName}}(itemToDelete: {{resourceName}}) {
      return this.{{resourcePropertyName}}Service
            .delete{{resourceClassName}}ById({ id: itemToDelete.id })
            .pipe(
              map(() => {
                this.messageService.success({ summaryKey: '{{resourceConstantName}}_DELETE.SUCCESS' });
                return {{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Succeeded();
              }),
              catchError((error) => {
                this.messageService.error({ summaryKey: '{{resourceConstantName}}_DELETE.ERROR' });
                return of(
                  {{resourcePropertyName}}SearchActions.delete{{resourceClassName}}Failed({ error })
                );
              })
            );
    }

      searchByUrl$`;

export class SearchEffectsStep implements GeneratorStep<DeleteGeneratorSchema> {
  isApplied(tree: Tree, options: DeleteGeneratorSchema): boolean {
    return isAlreadyGenerated(
      tree,
      searchPageFile(options, 'effects.ts'),
      'refreshSearchAfterDelete$'
    );
  }

  process(tree: Tree, options: DeleteGeneratorSchema): void {
    const context = getContext(options);
    const filePath = getEffectsPath(context);
    const content = tree.read(filePath, 'utf8') ?? '';
    const find = [/^/, 'searchByUrl$'];
    const replaceWith = [
      getImports(content, context),
      getGeneratedEffects(context),
    ];

    if (!content.includes('inject(PortalDialogService)')) {
      find.push('private readonly actions$ = inject(Actions)');
      replaceWith.push(`private readonly actions$ = inject(Actions)
        private readonly portalDialogService = inject(PortalDialogService)`);
    }

    safeReplace(
      `Modify ${context.resourceClassName}SearchEffects to include delete effects`,
      filePath,
      find,
      replaceWith,
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Effects';
  }
}

function getContext(options: DeleteGeneratorSchema): SearchEffectsContext {
  return {
    featureFileName: names(options.featureName).fileName,
    resourceFileName: names(options.resource).fileName,
    resourceClassName: names(options.resource).className,
    resourcePropertyName: names(options.resource).propertyName,
    resourceConstantName: names(options.resource).constantName,
    resourceName: options.resource,
  };
}

function getEffectsPath(context: SearchEffectsContext): string {
  return `src/app/${context.featureFileName}/pages/${context.resourceFileName}-search/${context.resourceFileName}-search.effects.ts`;
}

function getImports(content: string, context: SearchEffectsContext): string {
  const source = parse(content);
  return (
    missingSearchEffectsImports(content, context, ['filter']) +
    getDialogImport(content) +
    getDialogStateImport(source) +
    getResourceImport(source, context) +
    getIconImport(source)
  );
}

function getDialogImport(content: string): string {
  return content.includes('inject(PortalDialogService)')
    ? ''
    : `import { PortalDialogService } from '@onecx/angular-accelerator';\n`;
}

function getDialogStateImport(source: ts.SourceFile): string {
  return acceleratorSupplies(source, 'DialogState')
    ? ''
    : `import type { DialogState } from '@onecx/angular-accelerator';\n`;
}

function getResourceImport(
  source: ts.SourceFile,
  context: SearchEffectsContext
): string {
  return generatedSupplies(source, context.resourceName)
    ? ''
    : `import type { ${context.resourceName} } from 'src/app/shared/generated';`;
}

function getIconImport(source: ts.SourceFile): string {
  return suppliedSymbols(source, iconsModule).has('OpenngIcons')
    ? ''
    : `import { OpenngIcons } from '${iconsModule}';`;
}

function parse(content: string): ts.SourceFile {
  return ts.createSourceFile(
    'effects.ts',
    content,
    ts.ScriptTarget.Latest,
    true
  );
}

/** True when any import statement of the generated barrel supplies the symbol. */
function generatedSupplies(source: ts.SourceFile, symbol: string): boolean {
  return generatedModules.some((module) =>
    suppliedSymbols(source, module).has(symbol)
  );
}

function acceleratorSupplies(source: ts.SourceFile, symbol: string): boolean {
  return suppliedSymbols(source, '@onecx/angular-accelerator').has(symbol);
}

function getGeneratedEffects(context: SearchEffectsContext): string {
  return deleteEffects.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    return context[key as keyof SearchEffectsContext] ?? '';
  });
}
