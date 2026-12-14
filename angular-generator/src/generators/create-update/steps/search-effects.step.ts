import { Tree, names } from '@nx/devkit';

import { safeReplace } from '@onecx/generator-utils';
import { GeneratorStep } from '../../shared/generator.utils';
import { missingSearchEffectsImports } from '../../shared/search-effects-imports';
import { CreateUpdateGeneratorSchema } from '../schema';

interface SearchEffectsContext {
  featureFileName: string;
  resourceFileName: string;
  resourceClassName: string;
  resourceConstantName: string;
  resourcePropertyName: string;
  createRequestName: string;
  updateRequestName: string;
  createRequestPropertyName: string;
  updateRequestPropertyName: string;
}

const createUpdateEffects = `
      refreshSearchAfterCreateUpdate$ = createEffect(() => {
        return this.actions$.pipe(
          ofType(
            {{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded,
            {{resourcePropertyName}}SearchActions.update{{resourceClassName}}Succeeded
          ),
          concatLatestFrom(() => this.store.select({{resourcePropertyName}}SearchSelectors.selectCriteria)),
          switchMap(([, searchCriteria]) => this.performSearch(searchCriteria))
        );
      });

      editButtonClicked$ = createEffect(() => {
      return this.actions$.pipe(
        ofType({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked),
        concatLatestFrom(() =>
          this.store.select({{resourcePropertyName}}SearchSelectors.selectResults)
        ),
        map(([action, results]) => {
          return results.find((item) => item.id == action.id);
        }),
        mergeMap((itemToEdit) => this.openEditDialog(itemToEdit)),
        switchMap((dialogResult) => this.updateFromDialog(dialogResult)),
        catchError((error) => {
          this.messageService.error({
            summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.ERROR',
          });
          return of(
            {{resourcePropertyName}}SearchActions.update{{resourceClassName}}Failed({
              error,
            })
          );
        })
      );
    });

    private openEditDialog(itemToEdit: {{resourceClassName}} | undefined) {
      return this.portalDialogService.openDialog<{{resourceClassName}} | undefined>(
            '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.HEADER',
            {
              type: {{resourceClassName}}CreateUpdateComponent,
              inputs: {
                vm: {
                  itemToEdit,
                }
              },
            },
            '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.FORM.SAVE',
            '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.FORM.CANCEL', {
              baseZIndex: 100
            }
      );
    }

    private updateFromDialog(dialogResult: DialogState<{{resourceClassName}} | undefined> | null) {
          if (!dialogResult || dialogResult.button == 'secondary') {
            return of({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Cancelled());
          }
          if (!dialogResult?.result) {
            throw new Error('DialogResult was not set as expected!');
          }
          const itemToEditId = dialogResult.result.id;
          const itemToEdit = {
              dataObject: dialogResult.result
          } as {{updateRequestName}};
          return this.{{resourcePropertyName}}Service
            .update{{resourceClassName}}ById({id: itemToEditId, {{updateRequestPropertyName}}: itemToEdit})
            .pipe(
              map(() => {
                this.messageService.success({
                  summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.SUCCESS',
                });
                return {{resourcePropertyName}}SearchActions.update{{resourceClassName}}Succeeded();
              })
            );
    }

    createButtonClicked$ = createEffect(
      () => {
        return this.actions$.pipe(
          ofType({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked),
          switchMap(() => this.openCreateDialog()),
          switchMap((dialogResult) => this.createFromDialog(dialogResult)),
          catchError((error) => {
            this.messageService.error({
              summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.CREATE.ERROR',
            });
            return of(
              {{resourcePropertyName}}SearchActions.create{{resourceClassName}}Failed({
                error,
              })
            );
          })
        );
      }
    );

    private openCreateDialog() {
      return this.portalDialogService.openDialog<{{resourceClassName}} | undefined>(
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.HEADER',
              {
                type: {{resourceClassName}}CreateUpdateComponent,
                inputs: {
                  vm: {
                    itemToEdit: {},
                  }
                },
              },
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.FORM.SAVE',
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.FORM.CANCEL', {
                baseZIndex: 100
              }
      );
    }

    private createFromDialog(dialogResult: DialogState<{{resourceClassName}} | undefined> | null) {
            if (!dialogResult || dialogResult.button == 'secondary') {
              return of({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Cancelled());
            }
            if (!dialogResult?.result) {
              throw new Error('DialogResult was not set as expected!');
            }
            const toCreateItem = {
              dataObject: dialogResult.result
            } as {{createRequestName}};
            return this.{{resourcePropertyName}}Service
              .create{{resourceClassName}}({@@createRequestPropertyName@@: toCreateItem})
              .pipe(
                map(() => {
                  this.messageService.success({
                    summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.CREATE.SUCCESS',
                  });
                  return {{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded();
                })
              );
    }

      searchByUrl$`;

export class SearchEffectsStep
  implements GeneratorStep<CreateUpdateGeneratorSchema>
{
  process(tree: Tree, options: CreateUpdateGeneratorSchema): void {
    const context = getContext(options);
    const filePath = getEffectsPath(context);
    const content = tree.read(filePath, 'utf8') ?? '';
    const find = [/^/, 'searchByUrl$'];
    const replaceWith = [getImports(content, context), getGeneratedEffects(context)];

    if (!content.includes('inject(PortalDialogService)')) {
      find.push('private readonly actions$ = inject(Actions)');
      replaceWith.push(`
        private readonly actions$ = inject(Actions)
        private readonly portalDialogService = inject(PortalDialogService)
      `);
    }

    safeReplace(
      `Enhance ${context.resourceClassName}SearchEffects by adding create and edit effects, integrating PortalDialogService for dialog management, and updating imports to include necessary modules and services`,
      filePath,
      find,
      replaceWith,
      tree
    );
  }

  getTitle(): string {
    return 'Adapting Search Effects (create/update)';
  }
}

function getContext(options: CreateUpdateGeneratorSchema): SearchEffectsContext {
  return {
    featureFileName: names(options.featureName).fileName,
    resourceFileName: names(options.resource).fileName,
    resourceClassName: names(options.resource).className,
    resourceConstantName: names(options.resource).constantName,
    resourcePropertyName: names(options.resource).propertyName,
    createRequestName: options.createRequestName,
    updateRequestName: options.updateRequestName,
    createRequestPropertyName: names(options.createRequestName).propertyName,
    updateRequestPropertyName: names(options.updateRequestName).propertyName,
  };
}

function getEffectsPath(context: SearchEffectsContext): string {
  return `src/app/${context.featureFileName}/pages/${context.resourceFileName}-search/${context.resourceFileName}-search.effects.ts`;
}

function getImports(
  content: string,
  context: SearchEffectsContext
): string {
  const source = content;
  const dialogImport = source.includes('inject(PortalDialogService)')
    ? ''
    : `import { PortalDialogService } from '@onecx/angular-accelerator';\n`;
  const dialogStateImport = /import\s+(?:type\s*)?\{[^}]*\bDialogState\b[^}]*\}\s*from\s*['"]@onecx\/angular-accelerator['"]/.test(source)
    ? ''
    : `import type { DialogState } from '@onecx/angular-accelerator';\n`;
  const importExists = new RegExp(
    `import\\s+(?:type\\s*)?\\{[^}]*\\b${context.resourceClassName}\\b[^}]*\\}\\s*from\\s*['"](?:src/app/shared/generated|\\.\\./\\.\\./\\.\\./shared/generated)['"]`
  ).test(source);
  const resourceImport = importExists ? '' : `${context.resourceClassName},`;
  const effectsImports = missingSearchEffectsImports(source, context);
  return effectsImports + dialogImport + dialogStateImport + `import type {
        ${resourceImport}
        ${context.createRequestName},
        ${context.updateRequestName},
      } from 'src/app/shared/generated';` + `import { ${context.resourceClassName}CreateUpdateComponent } from './dialogs/${context.resourceFileName}-create-update/${context.resourceFileName}-create-update.component';`;
}

function getGeneratedEffects(context: SearchEffectsContext): string {
  return createUpdateEffects
    .replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
      return context[key as keyof SearchEffectsContext] ?? '';
    })
    .replace('@@createRequestPropertyName@@', context.createRequestPropertyName);
}
