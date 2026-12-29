import { Tree } from '@nx/devkit';
import { createTree } from '@nx/devkit/testing';
import { SearchEffectsSpecStep as CreateUpdateStep } from '../create-update/steps/search-effects.spec.step';
import { SearchEffectsSpecStep as DeleteStep } from '../delete/steps/search-effects.spec.step';
import { bookOptions } from './book-workflow.test-utils';

/** Specs of earlier generator versions: one file, without a test setup file. */
const path = 'src/app/books/pages/book-search/book-search.effects.spec.ts';
const marker = '// <<SPEC-EXTENSIONS-MARKER-!!!-DO-NOT-REMOVE-!!!>>';
const options = { ...bookOptions, createResponseName: 'CreateBookResponse' };

const legacySpec = `import { BookAPIService } from 'src/app/shared/generated';
TestBed.configureTestingModule({ providers: [BookAPIService] });
describe('search effects', () => {
  ${marker}
});
`;

function legacyTree(spec: string): Tree {
  const tree = createTree();
  tree.write(path, spec);
  return tree;
}

function content(tree: Tree): string {
  return tree.read(path, 'utf8') as string;
}

describe('given a legacy search effects spec without a dialog service', () => {
  it.each([
    ['create/update', new CreateUpdateStep(), 'UpdateBookResponse } from'],
    ['delete', new DeleteStep(), 'Book, BookAPIService } from'],
  ])(
    'when the %s tests are added, then the dialog service is imported and provided',
    (_name, step, generatedImport) => {
      const tree = legacyTree(legacySpec);

      step.process(tree, options);

      expect(content(tree)).toContain(
        "import { PortalDialogService } from '@onecx/angular-accelerator';"
      );
      expect(content(tree)).toContain('{ provide: PortalDialogService,');
      expect(content(tree)).toContain(generatedImport);
    }
  );
});

describe('given a legacy search effects spec that already has the tests', () => {
  it.each([
    ['create/update', new CreateUpdateStep(), 'createButtonClicked$'],
    ['delete', new DeleteStep(), 'deleteButtonClicked$'],
    ['delete refresh', new DeleteStep(), 'refreshSearchAfterDelete$'],
  ])(
    'when the %s step runs again, then nothing changes',
    (_name, step, suite) => {
      const spec = `describe('${suite}', () => {});\n${marker}\n`;
      const tree = legacyTree(spec);

      step.process(tree, options);

      expect(content(tree)).toBe(spec);
    }
  );
});
