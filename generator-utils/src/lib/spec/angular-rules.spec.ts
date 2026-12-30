import { parseSpec, SpecMode } from './index';
import { ANGULAR, errorsOf, spec, feature, workspace } from './spec.test-utils';

describe('a spec for an existing Angular app', () => {
  const page = 'src/app/order/pages';
  const app = workspace({
    'src/app/order/order.module.ts': '',
    'src/app/order/order.reducers.ts': 'search: orderSearchReducer',
    [`${page}/order-search/order-search.component.ts`]: '',
    [`${page}/order-search/order-search.actions.ts`]:
      "'Create order button clicked'",
    [`${page}/order-details/order-details.component.ts`]: '',
    [`${page}/summary/summary.component.ts`]: '',
    'src/app/car/car.module.ts': '',
    'src/app/car/car.reducers.ts': 'search: carSearchReducer',
    'src/app/car/pages/car-search/car-search.component.ts': '',
    'src/app/car/pages/car-search/car-search.actions.ts':
      "'Delete car button clicked'",
    'src/app/blocked/readme.txt': '',
  });
  const mode: SpecMode = { ...ANGULAR, workspace: app };

  it('given an existing feature, then new pages are accepted', () => {
    const result = parseSpec(
      spec(
        feature('order', '{type: delete}, {type: details, resource: Item}') +
          feature('car', '{type: create-update}')
      ),
      'x',
      mode
    );

    expect(result.features.map((f) => f.exists)).toEqual([true, true]);
  });

  it.each([
    [
      'order',
      '{type: search}',
      'already exists (src/app/order/pages/order-search)',
    ],
    [
      'order',
      '{type: search, resource: Item}',
      'feature "order" can have only one search page',
    ],
    [
      'order',
      '{type: details}',
      'already exists (src/app/order/pages/order-details)',
    ],
    [
      'order',
      '{type: create-update}',
      'create/update of "Order" already exists',
    ],
    [
      'order',
      '{type: ngrx-page, pageName: Summary}',
      'already exists (src/app/order/pages/summary)',
    ],
    ['car', '{type: delete}', 'delete of "Car" already exists'],
    ['blocked', '', 'src/app/blocked exists but is not a feature'],
    ['fresh', '{type: delete}', 'needs a search page for "Fresh"'],
  ])('given %s with %s, then it is refused', (name, content, message) => {
    expect(errorsOf(spec(feature(name, content)), mode)).toContain(message);
  });

  it('given a page named like another page, then it is a duplicate', () => {
    expect(
      errorsOf(
        spec(
          feature(
            'new',
            '{type: search}, {type: ngrx-page, pageName: NewSearch}'
          )
        ),
        mode
      )
    ).toContain('features[0].pages[1]: same page as features[0].pages[0]');
  });

  it('given an app without NgRx, then it is refused', () => {
    expect(
      errorsOf(spec(feature('a', '')), {
        ...ANGULAR,
        workspace: workspace({}, {}),
      })
    ).toContain('not an NgRx app');
  });
});
