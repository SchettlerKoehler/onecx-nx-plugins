import { parseSpec, SpecError, SpecMode } from './index';
import {
  ANGULAR,
  REACT,
  errorsOf,
  spec,
  feature,
  workspace,
} from './spec.test-utils';

describe('the order of a spec', () => {
  it('given any order, then features and pages get a fixed order and resources', () => {
    const result = parseSpec(
      spec(
        feature(
          'zoo',
          '{type: ngrx-page, pageName: B}, {type: delete}, {type: ngrx-page, pageName: A}, {type: create-update}, {type: details}, {type: search}'
        ) + '  - name: animal\n    resource: pet\n    pages: [{type: search}]\n'
      ),
      'onecx.yaml',
      ANGULAR
    );

    expect(result.features.map((f) => f.name)).toEqual(['animal', 'zoo']);
    expect(result.features[0].pages).toEqual([
      { type: 'search', resource: 'Pet' },
    ]);
    expect(
      result.features[1].pages.map(
        (p) => `${p.type}:${p.resource ?? p.pageName}`
      )
    ).toEqual([
      'search:Zoo',
      'details:Zoo',
      'create-update:Zoo',
      'delete:Zoo',
      'ngrx-page:A',
      'ngrx-page:B',
    ]);
  });

  it('given a feature without pages, then it has none', () => {
    const result = parseSpec(spec('  - name: order\n'), 'x', REACT);

    expect(result.features).toEqual([
      { name: 'order', resource: 'Order', exists: false, pages: [] },
    ]);
  });
});

describe('a file that cannot be used', () => {
  it.each([
    ['broken YAML', 'version: [', 'onecx.yaml is not valid YAML'],
    ['a repeated key', 'version: 1\nversion: 1\n', 'Map keys must be unique'],
    ['an empty file', '', '(file): must be an object'],
    ['a missing version', 'features: []', 'missing required key "version"'],
    ['another version', 'version: 2', 'version: must be 1'],
    [
      'an unknown key',
      'version: 1\nfeature: []',
      'unknown key "feature". Allowed: version, app, features',
    ],
    ['no feature', 'version: 1', 'features: nothing to add'],
    [
      'an empty feature list',
      'version: 1\nfeatures: []',
      'features: nothing to add',
    ],
  ])('given %s, then it says so', (_name, content, message) => {
    expect(errorsOf(content, ANGULAR)).toContain(message);
  });

  it.each([
    [
      ANGULAR,
      '{type: page}',
      'pages[0].type: must be one of search, details, create-update, delete, ngrx-page',
    ],
    [
      REACT,
      '{type: delete}',
      'pages[0].type: must be one of search, details, page',
    ],
    [ANGULAR, '{}', 'pages[0]: missing required key "type"'],
    [
      ANGULAR,
      '{type: search, editMode: true}',
      'pages[0]: unknown key "editMode". Allowed: type, resource, searchRequestName, searchResponseName, standalone',
    ],
    [
      ANGULAR,
      '{type: details, editMode: "yes"}',
      'pages[0].editMode: must be boolean',
    ],
    [ANGULAR, '{type: ngrx-page}', 'pages[0]: missing required key "pageName"'],
    [
      REACT,
      '{type: page, pageName: A}',
      'pages[0]: missing required key "pageTitle"',
    ],
    [
      REACT,
      '{type: page, pageName: A, pageTitle: ""}',
      'pages[0].pageTitle: must not be empty',
    ],
    [
      ANGULAR,
      '{type: search, resource: ../x}',
      'pages[0].resource: "../x" is invalid. Use a letter first',
    ],
    [ANGULAR, 'search', 'pages[0]: must be an object'],
  ])(
    'given %j with the page %s, then it names the place',
    (mode, page, message) => {
      expect(errorsOf(spec(feature('order', page)), mode)).toContain(message);
    }
  );

  it('given several mistakes, then all are reported together', () => {
    const message = errorsOf(
      spec(
        feature(
          'order',
          '{type: search, nope: 1}, {type: search, resource: Item}'
        ) +
          feature('Order', '') +
          '  - pages: [{type: delete}]\n  - 5\n' +
          '  - name: car\n    pages: 5\n  - name: van\n    pages: [{type: create-update}, 3]\n'
      ),
      ANGULAR
    );

    expect(message).toContain('unknown key "nope"');
    expect(message).toContain('features[1].name: duplicate feature "Order"');
    expect(message).toContain('features[2]: missing required key "name"');
    expect(message).toContain('features[3]: must be an object');
    expect(message).toContain('features[4].pages: must be array');
    expect(message).toContain('needs a search page for "Van"');
    expect(message).toContain('feature "order" can use "search" only once');
  });

  it('given a mistake, then the error says which kind it is', () => {
    expect(() => parseSpec('version: 2', 'x', ANGULAR)).toThrow(SpecError);
  });

  it('given an app without package.json, then it is refused', () => {
    const empty = { ...workspace({}), read: () => null };

    expect(
      errorsOf(spec(feature('a', '')), { ...ANGULAR, workspace: empty })
    ).toContain('not an NgRx app');
  });

  it.each([ANGULAR, REACT])(
    'given an empty "features" key for $family, then the errors are listed',
    (mode) => {
      expect(errorsOf('version: 1\nfeatures:\n', mode)).toMatch(
        /is not a valid spec:[\s\S]*features: nothing to add/
      );
    }
  );

  it('given an app section for an existing app, then it is refused', () => {
    expect(
      errorsOf(`${spec(feature('a', ''))}app: {flavor: ngrx}`, ANGULAR)
    ).toContain('app: only create-workspace takes this section');
  });
});

describe('a file for a new app', () => {
  const NEW: SpecMode = { mode: 'new-app' };

  it.each([
    ['ngrx', 'angular'],
    ['react', 'react'],
  ])('given the flavor %s, then it is accepted without features', (flavor) => {
    const result = parseSpec(
      `version: 1\napp: {flavor: ${flavor}, directory: ., ci: github, appPrefix: ""}`,
      'x',
      NEW
    );

    expect(result.app).toEqual({
      flavor,
      directory: '.',
      ci: 'github',
      appPrefix: '',
    });
    expect(result.features).toEqual([]);
  });

  it.each([
    ['no app section', 'version: 1', 'app.flavor is required'],
    ['no flavor', 'version: 1\napp: {}', 'app.flavor is required'],
    [
      'an unknown flavor',
      'version: 1\napp: {flavor: vue}',
      'app.flavor is required. Use one of: angular, ngrx, standalone-ngrx, react',
    ],
    [
      'a wrong directory',
      'version: 1\napp: {flavor: ngrx, directory: x}',
      'app.directory: must be one of .',
    ],
    [
      'a React option for Angular',
      'version: 1\napp: {flavor: ngrx, styles: tailwind}',
      'app: unknown key "styles"',
    ],
    [
      'a wrong prefix',
      'version: 1\napp: {flavor: react, appPrefix: A}',
      'app.appPrefix: "A" is invalid',
    ],
    [
      'the reserved feature',
      `version: 1\napp: {flavor: ngrx}\nfeatures: [{name: Shared}]`,
      'the name "Shared" is reserved',
    ],
  ])('given %s, then it is refused', (_name, content, message) => {
    expect(errorsOf(content, NEW)).toContain(message);
  });
});
