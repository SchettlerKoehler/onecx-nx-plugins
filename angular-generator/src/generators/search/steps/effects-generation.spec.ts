import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { SearchEffectsStep as DetailsStep } from '../../details/steps/search-effects.step';
import { SearchEffectsStep as CreateUpdateStep } from '../../create-update/steps/search-effects.step';
import { SearchEffectsStep as DeleteStep } from '../../delete/steps/search-effects.step';
import { expectDetailsActionReferencesToTypeCheck } from './details-actions-typecheck.test-utils';
import {
  effectsPath,
  expectUniqueActionEvents,
  expectValidTypescript,
  generateNavigation,
  options,
  renderDetailsActions,
  renderEffects,
  StepName,
} from './effects-generation.test-utils';

it.each<[string, StepName[]]>([
  ['details alone', ['details']],
  ['details then create/update', ['details', 'create']],
  ['create/update then details', ['create', 'details']],
  ['details then delete', ['details', 'delete']],
  ['delete then details', ['delete', 'details']],
  ['details, create/update, delete', ['details', 'create', 'delete']],
  ['details, delete, create/update', ['details', 'delete', 'create']],
  ['delete, create/update, details', ['delete', 'create', 'details']],
  ['delete, details, create/update', ['delete', 'details', 'create']],
  ['create/update, details, delete', ['create', 'details', 'delete']],
  ['create/update, delete, details', ['create', 'delete', 'details']],
])('composes generated navigation: %s', (_label, order) => {
  const { effects, navigation, actions } = generateNavigation(order);
  expectValidTypescript(effects);
  expectValidTypescript(navigation);
  expectValidTypescript(actions);
  expect(effects.match(/navigateToOrderDetailsPage\$/g)).toHaveLength(1);
  expect(effects).toContain(
    'navigateToDetails(this.actions$, this.store, this.router)'
  );
  expect(navigation.match(/function navigateToDetails\(/g)).toHaveLength(1);
  expect(
    navigation.match(/bookSearchActions\.detailsButtonClicked/g)
  ).toHaveLength(1);
  expect(navigation.match(/\bselectUrl\b/g)).toHaveLength(2);
  expect(actions.match(/'Details button clicked'/g)).toHaveLength(1);
  expect(actions.match(/'Delete book button clicked'/g)?.length ?? 0).toBe(
    order.includes('delete') ? 1 : 0
  );
  expect(actions.match(/'Create book button clicked'/g)?.length ?? 0).toBe(
    order.includes('create') ? 1 : 0
  );
  expectUniqueActionEvents(actions);
});

it.each([
  ['create/update alone', [new CreateUpdateStep()]],
  ['delete alone', [new DeleteStep()]],
  ['create/update then delete', [new CreateUpdateStep(), new DeleteStep()]],
  ['delete then create/update', [new DeleteStep(), new CreateUpdateStep()]],
])('composes details and %s', (_label, steps) => {
  const tree = createTree();
  tree.write(effectsPath, renderEffects('search'));
  new DetailsStep().process(tree, options);
  for (const step of steps) {
    tree.write(
      effectsPath,
      ts
        .createPrinter()
        .printFile(
          ts.createSourceFile(
            effectsPath,
            tree.read(effectsPath, 'utf8'),
            ts.ScriptTarget.Latest,
            true
          )
        )
    );
    step.process(tree, options);
  }
  const source = tree.read(effectsPath, 'utf8');
  expectValidTypescript(source);
  expect(
    source.match(/portalDialogService\s*=\s*inject\(PortalDialogService\)/g)
  ).toHaveLength(1);
  expect(source).toContain('detailsButtonClicked');
  expect(source.includes('refreshSearchAfterCreateUpdate$')).toBe(
    steps.some((step) => step instanceof CreateUpdateStep)
  );
  expect(source.includes('refreshSearchAfterDelete$')).toBe(
    steps.some((step) => step instanceof DeleteStep)
  );
  expect(source).toContain('this.performSearch(searchCriteria)');
});

it.each([
  [false, false],
  [true, false],
  [false, true],
  [true, true],
])(
  'renders details effects with edit=%s and delete=%s',
  (editMode, allowDelete) => {
    const source = renderEffects('details', { editMode, allowDelete });
    const actions = renderDetailsActions({ editMode, allowDelete });
    expectValidTypescript(source);
    expectDetailsActionReferencesToTypeCheck(source, actions);
    for (const outcome of ['cancelled', 'succeeded', 'failed']) {
      expect(actions.includes(`'Delete Book ${outcome}'`)).toBe(allowDelete);
    }
    expect(source.includes('inject(PortalDialogService)')).toBe(
      editMode || allowDelete
    );
  }
);
