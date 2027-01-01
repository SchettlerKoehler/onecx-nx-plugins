import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { printGenerationReport } from './generation-report';

describe('the report after a generation', () => {
  let printed: string;
  let log: jest.SpyInstance;

  beforeEach(() => {
    printed = '';
    log = jest.spyOn(console, 'log').mockImplementation((text) => {
      printed += `${text}\n`;
    });
  });
  afterEach(() => log.mockRestore());

  function changedTree() {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('b.ts', '// ACTION S3: add criteria\n');
    tree.write('a.ts', 'AN ACTION OF CONTRACT\n// ACTION: translate\n');
    tree.write('gone.ts', '');
    tree.write('package.json', '{}');
    return tree;
  }

  it('given changes, then it lists new files and the open places', () => {
    printGenerationReport(changedTree());

    expect(printed).toMatch(
      /Created files:\n[\s\S]* {2}a\.ts\n {2}b\.ts\n {2}gone\.ts\n/
    );
    expect(printed).toContain(
      'Open ACTION places:\n  a.ts:2: // ACTION: translate\n  b.ts:1: // ACTION S3: add criteria'
    );
    expect(printed).not.toContain('OF CONTRACT');
  });

  it('given the files on disk, then it reports them as they are there', () => {
    const tree = changedTree();
    const root = mkdtempSync(join(tmpdir(), 'report-'));
    writeFileSync(join(root, 'a.ts'), '\n\n// ACTION: formatted\n');
    Object.defineProperty(tree, 'root', { value: root });

    printGenerationReport(tree);
    rmSync(root, { recursive: true });

    expect(printed).toContain('a.ts:3: // ACTION: formatted');
    expect(printed).not.toContain('gone.ts');
  });
});
