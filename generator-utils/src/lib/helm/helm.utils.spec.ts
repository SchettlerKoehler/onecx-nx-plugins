import { parse } from 'yaml';
import { COMMENT_KEY, HelmValuesUtil } from '../../index';

describe('given values without a permission section', () => {
  it('when permissions are set, then the missing sections are created', () => {
    const values = new HelmValuesUtil('name: app\n');

    const result = values
      .permissions()
      .set('BOOK', { EDIT: 'Edit' })
      .done()
      .finalize();

    expect(parse(result)).toEqual({
      name: 'app',
      app: {
        operator: {
          permission: { spec: { permissions: { BOOK: { EDIT: 'Edit' } } } },
        },
      },
    });
  });
});

describe('given values with an existing permission', () => {
  const existing = `app:
  operator:
    permission:
      spec:
        permissions:
          BOOK:
            EDIT: Edit
`;
  const entry = () => new HelmValuesUtil(existing).permissions();

  it('when it is set without options, then the existing entry wins', () => {
    const section = entry().set('BOOK', { VIEW: 'View' });

    expect(section.get('BOOK')).toEqual({ EDIT: 'Edit' });
  });

  it('when it is extended, then both entries are kept', () => {
    const section = entry().set(
      'BOOK',
      { VIEW: 'View' },
      { existStrategy: 'extend' }
    );

    expect(section.get('BOOK')).toEqual({ EDIT: 'Edit', VIEW: 'View' });
  });

  it('when it is replaced, then only the new entry remains', () => {
    const section = entry().set(
      'BOOK',
      { VIEW: 'View' },
      { existStrategy: 'replace' }
    );

    expect(section.get('BOOK')).toEqual({ VIEW: 'View' });
  });
});

describe('given a comment for a new entry', () => {
  it('when the values are written, then the comment is a YAML comment', () => {
    const values = new HelmValuesUtil('name: app\n');

    const result = values
      .full()
      .set(
        'extra',
        { key: 'value' },
        { existStrategy: 'skip', comment: 'Added by the generator' }
      )
      .done()
      .finalize();

    expect(result).toContain('# Added by the generator');
    expect(result).not.toContain(COMMENT_KEY);
  });
});
