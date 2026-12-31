import { parseSpec, SpecMode } from './index';
import { REACT, errorsOf, spec, feature, workspace } from './spec.test-utils';

describe('a spec for an existing React app', () => {
  const app = workspace({
    'src/pages/order/index.tsx': '',
    'src/pages/order/order-details/order-details.page.tsx': '',
    'src/components/order/order-search-results-section.component.tsx': '',
    'src/router.tsx': [
      "import OrderDetailsPage from './pages/order/order-details/order-details.page';",
      "import SummaryPage from './pages/order/summary/summary.page';",
      'path: `${href}/order/:id`,',
    ].join('\n'),
  });
  const mode: SpecMode = { ...REACT, workspace: app };

  it('given a second search for another resource, then it is accepted', () => {
    expect(() =>
      parseSpec(
        spec(feature('order', '{type: search, resource: Item}')),
        'x',
        mode
      )
    ).not.toThrow();
  });

  it.each([
    [
      'order',
      '{type: details}',
      'already exists (src/pages/order/order-details)',
    ],
    [
      'order',
      '{type: details, resource: Item}',
      'feature "order" can have only one details page',
    ],
    [
      'car',
      '{type: details, resource: Order}',
      'a details page for "Order" already exists',
    ],
    [
      'car',
      '{type: search, resource: Order}',
      'a search page for "Order" already exists',
    ],
    [
      'car',
      '{type: page, pageName: Summary, pageTitle: S}',
      'a page named "Summary" already exists',
    ],
  ])('given %s with %s, then it is refused', (name, content, message) => {
    expect(errorsOf(spec(feature(name, content)), mode)).toContain(message);
  });

  it.each([
    ['{type: search, resource: A}', 'duplicate'],
    ['{type: page, pageName: A, pageTitle: A}', 'duplicate'],
  ])('given %s in two features, then the second is refused', (content) => {
    expect(
      errorsOf(spec(feature('one', content) + feature('two', content)), REACT)
    ).toContain('features[1].pages[0]: same page as features[0].pages[0]');
  });

  it('given two details pages in one feature, then the second is refused', () => {
    expect(
      errorsOf(
        spec(feature('one', '{type: details}, {type: details, resource: B}')),
        REACT
      )
    ).toContain('feature "one" can have only one details page');
  });

  it.each([
    ['order(s', '{type: details}'],
    ['order', '{type: details, resource: "a("}'],
    ['order', '{type: page, pageName: "a(", pageTitle: A}'],
  ])('given %s with %s, then the invalid name is reported', (name, page) => {
    expect(errorsOf(spec(feature(name, page)), mode)).toMatch(
      /"(order\(s|a\()" is invalid/
    );
  });

  it('given a feature with only a details page, then a search is accepted', () => {
    const detailsOnly = workspace({
      'src/pages/order/index.tsx': '',
      'src/pages/order/order-details/order-details.page.tsx': '',
      'src/components/order/order-detail/order-details-form.tsx': '',
    });

    expect(() =>
      parseSpec(spec(feature('order', '{type: search}')), 'x', {
        ...REACT,
        workspace: detailsOnly,
      })
    ).not.toThrow();
  });

  it('given an app without React, then it is refused', () => {
    expect(
      errorsOf(spec(feature('a', '')), {
        ...REACT,
        workspace: workspace({}, {}),
      })
    ).toContain('not a React app');
  });
});
