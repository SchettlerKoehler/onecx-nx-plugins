/** Effect suites of the create and edit dialogs, with placeholders for the resource. */
export const createUpdateSpecs = `
      describe('refreshSearchAfterCreateUpdate$', () => {
        it('given a failing search, when results refresh after saving, then a loading failure is dispatched', () => new Promise<void>((done) => {
          const mockError = 'Refresh search failed';

          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectCriteria, {});
          {{resourcePropertyName}}Service.search{{resourceClassName}}Items.mockReturnValueOnce(throwError(() => mockError));

          effects.refreshSearchAfterCreateUpdate$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.{{resourcePropertyName}}SearchResultsLoadingFailed({ error: mockError }));
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded());
        }));
      });

      describe('editButtonClicked$', () => {
        const item = { id: 'test-123', name: 'Item' };
        beforeEach(() => {
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item]);
          store.refreshState();
        });

        it('given two rows, when the second one is edited and confirmed, then its changes are saved and success is shown', async () => {
          const other = { id: 'test-456', name: 'Other' };
          store.overrideSelector({{resourcePropertyName}}SearchSelectors.selectResults, [item, other]);
          store.refreshState();
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: { ...other, name: 'Changed' } }) as never);
          {{resourcePropertyName}}Service.update{{resourceClassName}}ById.mockReturnValue(of({} as HttpEvent<{{updateResponseName}}>));

          const emitted = new Promise((resolve) => effects.editButtonClicked$.pipe(take(1)).subscribe(resolve));
          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-456' }));

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Succeeded());
          expect(portalDialogService.openDialog).toHaveBeenLastCalledWith(
              '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.HEADER',
              { type: expect.any(Function), inputs: { vm: { itemToEdit: other } } },
              '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.FORM.SAVE',
              '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.FORM.CANCEL',
              { baseZIndex: 100 }
            );
          expect({{resourcePropertyName}}Service.update{{resourceClassName}}ById).toHaveBeenLastCalledWith({
            id: 'test-456',
            {{updateRequestPropertyName}}: { dataObject: { ...other, name: 'Changed' } },
          });
          expect(messageService.success).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.SUCCESS' });
        });

        it('given an edit dialog, when it is closed without a choice, then the update is cancelled', async () => {
          portalDialogService.openDialog.mockReturnValue(of(null) as never);

          const emitted = new Promise((resolve) => effects.editButtonClicked$.pipe(take(1)).subscribe(resolve));
          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Cancelled());
        });

        it('given an edit dialog, when it is cancelled, then the update is cancelled without a service call', () => new Promise<void>((done) => {

          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: null }) as never);

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Cancelled.type);

            expect({{resourcePropertyName}}Service.update{{resourceClassName}}ById).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        }));

        it('given a confirmed edit, when the update call fails, then failure is dispatched and shown', () => new Promise<void>((done) => {
          const dialog = { button: 'primary', result: { ...item } };
          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.update{{resourceClassName}}ById.mockReturnValue(throwError(() => 'Update failed'));

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.update{{resourceClassName}}Failed({ error: 'Update failed' }));

            expect(messageService.error).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.UPDATE.ERROR' });
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        }));

        it('given a confirmed edit dialog, when it returns no result, then an update failure is dispatched', () => new Promise<void>((done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: undefined }) as never);

          effects.editButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({ type: {{resourcePropertyName}}SearchActions.update{{resourceClassName}}Failed.type, error: new Error('DialogResult was not set as expected!') });

            expect({{resourcePropertyName}}Service.update{{resourceClassName}}ById).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.edit{{resourceClassName}}ButtonClicked({ id: 'test-123' }));
        }));
      });

      describe('createButtonClicked$', () => {
        it('given a confirmed create dialog, when creation succeeds, then the new item is saved and success is shown', async () => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: { name: 'New' } }) as never);
          {{resourcePropertyName}}Service.create{{resourceClassName}}.mockReturnValue(of({}) as never);

          const emitted = new Promise((resolve) => effects.createButtonClicked$.pipe(take(1)).subscribe(resolve));
          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Succeeded());
          expect(portalDialogService.openDialog).toHaveBeenLastCalledWith(
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.HEADER',
              { type: expect.any(Function), inputs: { vm: { itemToEdit: {} } } },
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.FORM.SAVE',
              '{{resourceConstantName}}_CREATE_UPDATE.CREATE.FORM.CANCEL',
              { baseZIndex: 100 }
            );
          expect({{resourcePropertyName}}Service.create{{resourceClassName}}).toHaveBeenLastCalledWith({
            {{createRequestPropertyName}}: { dataObject: { name: 'New' } },
          });
          expect(messageService.success).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.CREATE.SUCCESS' });
        });

        it('given a create dialog, when it is closed without a choice, then creation is cancelled', async () => {
          portalDialogService.openDialog.mockReturnValue(of(null) as never);

          const emitted = new Promise((resolve) => effects.createButtonClicked$.pipe(take(1)).subscribe(resolve));
          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());

          expect(await emitted).toEqual({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Cancelled());
        });

        it('given a create dialog, when it is cancelled, then creation is cancelled without a service call', () => new Promise<void>((done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'secondary', result: { name: 'x' } }) as never);

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action.type).toBe({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Cancelled.type);
            expect({{resourcePropertyName}}Service.create{{resourceClassName}}).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        }));

        it('given a confirmed create dialog, when it returns no result, then a creation failure is dispatched', () => new Promise<void>((done) => {
          portalDialogService.openDialog.mockReturnValue(of({ button: 'primary', result: undefined }) as never);

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({ type: {{resourcePropertyName}}SearchActions.create{{resourceClassName}}Failed.type, error: new Error('DialogResult was not set as expected!') });
            expect({{resourcePropertyName}}Service.create{{resourceClassName}}).not.toHaveBeenCalled();
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        }));

        it('given a confirmed create dialog, when the create call fails, then failure is dispatched and shown', () => new Promise<void>((done) => {
          const dialog = { button: 'primary', result: { name: 'New' } };
          portalDialogService.openDialog.mockReturnValue(of(dialog) as never);
          {{resourcePropertyName}}Service.create{{resourceClassName}}.mockReturnValue(throwError(() => 'API Error'));

          effects.createButtonClicked$.pipe(take(1)).subscribe((action) => {
            expect(action).toEqual({{resourcePropertyName}}SearchActions.create{{resourceClassName}}Failed({ error: 'API Error' }));
            expect(messageService.error).toHaveBeenLastCalledWith({ summaryKey: '{{resourceConstantName}}_CREATE_UPDATE.CREATE.ERROR' });
            done();
          });

          actions$.next({{resourcePropertyName}}SearchActions.create{{resourceClassName}}ButtonClicked());
        }));
      });
    `;
