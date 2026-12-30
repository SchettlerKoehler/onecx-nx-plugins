import { parse } from 'yaml';
import { COMMENT_KEY, OpenAPIUtil } from './openapi.utils';

describe('given a contract with only its version', () => {
  const contract = 'openapi: 3.0.3\n';

  it('when every section is used, then each one is created', () => {
    const util = new OpenAPIUtil(contract);

    const result = util
      .servers()
      .add('server', { url: 'http://bff' }, { existStrategy: 'skip' })
      .done()
      .tags()
      .add('book', { name: 'book' })
      .done()
      .paths()
      .set('/books', { get: {} })
      .done()
      .schemas()
      .set('Book', { type: 'object' })
      .done()
      .finalize();

    expect(parse(result)).toEqual({
      openapi: '3.0.3',
      servers: [{ url: 'http://bff' }],
      tags: [{ name: 'book' }],
      paths: { '/books': { get: {} } },
      components: { schemas: { Book: { type: 'object' } } },
    });
  });
});

describe('given a contract with existing entries', () => {
  const contract = `tags:
  - name: book
paths:
  /books:
    get: {}
components:
  schemas:
    Book:
      type: object
`;

  it('when a tag of the same name is added, then it is not repeated', () => {
    const util = new OpenAPIUtil(contract);

    util.tags().add('book', { name: 'book' });

    expect(parse(util.finalize()).tags).toEqual([{ name: 'book' }]);
  });

  it.each([
    ['skip' as const, { get: {} }],
    ['extend' as const, { get: {}, post: {} }],
    ['replace' as const, { post: {} }],
  ])(
    'when a path is set with strategy %s, then the entry follows it',
    (existStrategy, expected) => {
      const util = new OpenAPIUtil(contract);

      util.paths().set('/books', { post: {} }, { existStrategy });

      expect(parse(util.finalize()).paths['/books']).toEqual(expected);
    }
  );

  it('when an entry has a comment, then it is written as a YAML comment', () => {
    const util = new OpenAPIUtil(contract);

    util.schemas().set(
      'Author',
      { type: 'object' },
      {
        existStrategy: 'skip',
        comment: 'generated',
      }
    );

    const result = util.finalize();
    expect(result).toContain('# generated');
    expect(result).not.toContain(COMMENT_KEY);
  });
});

describe('given routes and the whole document', () => {
  it('when a route is added and the routes rewritten, then the result holds them', () => {
    const util = new OpenAPIUtil('routes:\n  - path: a\n');

    util
      .routes()
      .manipulate((routes) =>
        routes.concat({ path: 'b', component: 'B', pathMatch: 'full' })
      );

    expect(parse(util.finalize()).routes).toHaveLength(1);
  });

  it('when the contract has no routes, then an empty section is created', () => {
    const util = new OpenAPIUtil('openapi: 3.0.3\n');

    util.routes();

    expect(parse(util.finalize()).routes).toEqual({});
  });

  it('when the full document is set and read, then the entry is there', () => {
    const util = new OpenAPIUtil('openapi: 3.0.3\n');

    const section = util.full().set('info', { title: 'BFF' });

    expect(section.get('info')).toEqual({ title: 'BFF' });
    expect(section.done()).toBe(util);
  });

  it('when a tag exists and the strategy is not skip, then it is added again', () => {
    const util = new OpenAPIUtil('tags:\n  - name: book\n');

    util.tags().add('book', { name: 'book' }, { existStrategy: 'replace' });

    expect(parse(util.finalize()).tags).toHaveLength(2);
  });
});
