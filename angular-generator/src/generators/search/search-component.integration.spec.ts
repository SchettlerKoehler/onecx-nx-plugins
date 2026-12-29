/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import * as ts from 'typescript';
import deleteGenerator from '../delete/generator';
import {
  bookOptions,
  generateBookWorkflow,
} from '../shared/book-workflow.test-utils';
import { countRowListGridDataImports } from '../shared/search-component.test-utils';

describe('generated search component', () => {
  it('parses and imports RowListGridData once after all related generators', async () => {
    const argv = process.argv;
    process.argv = [...argv, '--non-interactive', '--resource', 'Book'];
    try {
      const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
      await generateBookWorkflow(tree);
      await deleteGenerator(tree, bookOptions);

      const path = 'src/app/books/pages/book-search/book-search.component.ts';
      const content = tree.read(path, 'utf8');
      if (content === null) throw new Error(`Missing generated file: ${path}`);
      const result = ts.transpileModule(content, {
        fileName: path,
        reportDiagnostics: true,
      });
      expect(
        result.diagnostics?.map((diagnostic) =>
          ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
        )
      ).toEqual([]);
      expect(countRowListGridDataImports(path, content)).toBe(1);
      for (const method of ['details', 'create', 'edit', 'delete']) {
        expect(content).toMatch(new RegExp(`\\b${method}\\(`));
      }
      for (const action of [
        'detailsButtonClicked',
        'createBookButtonClicked',
        'editBookButtonClicked',
        'deleteBookButtonClicked',
      ]) {
        expect(content).toContain(`bookSearchActions.${action}(`);
      }
    } finally {
      process.argv = argv;
    }
  }, 60000);
});
