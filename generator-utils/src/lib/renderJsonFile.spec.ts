import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { renderJsonFile } from '../index';

describe('given a JSON template', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'render-json-'));
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('when it is rendered, then the options fill the placeholders', () => {
    const template = join(directory, 'en.json.template');
    writeFileSync(template, '{ "<%= name %>": "Book" }');

    const result = renderJsonFile(template, { name: 'TITLE' });

    expect(result).toEqual({ TITLE: 'Book' });
  });
});
