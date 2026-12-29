/**
 * The create/update search effects appended to the generated effects file.
 * `{{placeholder}}` tokens are replaced by the step from its own context.
 */
export const createUpdateEffectsTemplate = `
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
