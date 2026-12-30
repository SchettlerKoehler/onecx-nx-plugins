import { fillPlaceholders } from './fill-placeholders';

describe('fillPlaceholders', () => {
  it('given a value for each placeholder, when filling, then every occurrence is replaced', () => {
    const template = '{{verb}}{{resource}} and {{resource}}';

    const result = fillPlaceholders(template, {
      verb: 'delete',
      resource: 'Book',
    });

    expect(result).toBe('deleteBook and Book');
  });

  it('given a placeholder without a value, when filling, then it becomes empty', () => {
    const template = 'load{{unknown}}Books';

    const result = fillPlaceholders(template, {});

    expect(result).toBe('loadBooks');
  });
});
