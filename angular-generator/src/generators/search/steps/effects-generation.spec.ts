import { createTree } from '@nx/devkit/testing';
import * as ts from 'typescript';
import { SearchEffectsStep as DetailsStep } from '../../details/steps/search-effects.step';
import { SearchEffectsStep as CreateUpdateStep } from '../../create-update/steps/search-effects.step';
import { SearchEffectsStep as DeleteStep } from '../../delete/steps/search-effects.step';
import { GeneratorStep } from '../../shared/generator.utils';
import { expectDetailsActionReferencesToTypeCheck } from './details-actions-typecheck.test-utils';
import {
  effectsPath,
  expectUniqueActionEvents,
  expectValidTypescript,
  generateNavigation,
  importedNames,
  options,
  renderDetailsActions,
  renderEffects,
  StepName,
} from './effects-generation.test-utils';

const requestSymbols = ['Book', 'CreateBookRequest', 'UpdateBookRequest'];

/** Symbols the create/update step imports, plus the shared effect helpers. */
const createStepSymbols = [
  'Book',
  'CreateBookRequest',
  'UpdateBookRequest',
  'BookCreateUpdateComponent',
  'createEffect',
  'ofType',
  'concatLatestFrom',
];

/** Symbols the delete step imports, plus the shared effect helpers. */
const deleteStepSymbols = [
  'Book',
  'OpenngIcons',
  'createEffect',
  'ofType',
  'concatLatestFrom',
];

/** Sibling statements already supplying the create/update step's symbols. */
const createSupplied = [
  "import type { Book, CreateBookRequest, UpdateBookRequest } from 'src/app/shared/generated';",
  "import type { DialogState } from '@onecx/angular-accelerator';",
  "import { BookCreateUpdateComponent } from './dialogs/book-create-update/book-create-update.component';",
  '',
].join('\n');

/**
 * Sibling statements already supplying the delete step's symbols. `Book` is
 * aliased here, so the step still binds the plain name its effects reference.
 */
const deleteSupplied = [
  "import type { Book as PreBook } from 'src/app/shared/generated';",
  "import type { DialogState } from '@onecx/angular-accelerator';",
  "import { OpenngIcons } from '@openng/optimus-ui/api';",
  '',
].join('\n');

const requestImportBlock = /import type \{[^}]*\} from 'src\/app\/shared\/generated';/;

/** Applies a step to a tree, formatting the file before each further run. */
function applyStep(
  step: GeneratorStep<unknown>,
  prefix = '',
  runs = 1
): string {
  const tree = createTree();
  tree.write(effectsPath, `${prefix}${renderEffects('search')}`);
  for (let run = 0; run < runs; run += 1) {
    tree.write(effectsPath, printSource(tree.read(effectsPath, 'utf8')));
    step.process(tree, options);
  }
  return tree.read(effectsPath, 'utf8');
}

/** Formats generated source the way a generator re-reads it. */
function printSource(source: string): string {
  const file = ts.createSourceFile(
    effectsPath,
    source,
    ts.ScriptTarget.Latest,
    true
  );
  return ts.createPrinter().printFile(file);
}

function expectImportedTimes(source: string, symbols: string[], times: number) {
  for (const symbol of symbols) {
    expect(importedNames(source, symbol)).toHaveLength(times);
  }
}

it.each([
  ['create/update', new CreateUpdateStep(), createStepSymbols],
  ['delete', new DeleteStep(), deleteStepSymbols],
])(
  'given the %s step ran twice, when effects are regenerated, then every import identifier stays unique',
  (_label, step, symbols) => {
    const source = applyStep(step, '', 2);
    expectValidTypescript(source);
    expectImportedTimes(source, symbols, 1);
  }
);

it('given create/update ran twice, when the request import block is read, then each symbol occurs once', () => {
  const source = applyStep(new CreateUpdateStep(), '', 2);
  const blocks = source.match(new RegExp(requestImportBlock, 'g'));
  expect(blocks).toHaveLength(1);
  expect(blocks?.[0].replace(/\s+/g, ' ')).toBe(
    "import type { Book, CreateBookRequest, UpdateBookRequest, } from 'src/app/shared/generated';"
  );
  expect(requestSymbols.map((s) => importedNames(source, s))).toEqual([
    ['Book'],
    ['CreateBookRequest'],
    ['UpdateBookRequest'],
  ]);
});

it(
  'given a sibling statement supplies Book under another name, when the delete step is generated, then Book is still emitted once',
  () => {
    const source = applyStep(new DeleteStep(), deleteSupplied);
    expectValidTypescript(source);
    expect(source).toContain(deleteSupplied);
    expect(importedNames(source, 'Book')).toEqual(['Book']);
    expect(importedNames(source, 'OpenngIcons')).toHaveLength(1);
    expect(importedNames(source, 'DialogState')).toHaveLength(1);
  }
);

it(
  'given sibling statements supply every create/update symbol, when the step is generated, then no import is added',
  () => {
    const source = applyStep(new CreateUpdateStep(), createSupplied);
    expectValidTypescript(source);
    expect(source).toContain(createSupplied.trimEnd());
    expect(importedNames(source, 'Book')).toHaveLength(1);
    expect(importedNames(source, 'CreateBookRequest')).toHaveLength(1);
    expect(importedNames(source, 'UpdateBookRequest')).toHaveLength(1);
    expect(importedNames(source, 'BookCreateUpdateComponent')).toHaveLength(1);
    expect(importedNames(source, 'DialogState')).toHaveLength(1);
    expect(importedNames(source, 'PortalDialogService')).toHaveLength(1);
  }
);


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
