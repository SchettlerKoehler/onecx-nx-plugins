import { Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { GeneratorStepError } from '@onecx/generator-utils';
import { SearchEffectsSpecStep as CreateEffectsSpec } from '../create-update/steps/search-effects.spec.step';
import { SearchEffectsStep as CreateEffects } from '../create-update/steps/search-effects.step';
import { SearchTestsStep as CreateTests } from '../create-update/steps/search-tests.step';
import { SearchEffectsSpecStep as DeleteEffectsSpec } from '../delete/steps/search-effects.spec.step';
import { SearchEffectsStep as DeleteEffects } from '../delete/steps/search-effects.step';
import { SearchTestsStep as DeleteTests } from '../delete/steps/search-tests.step';
import { SearchEffectsStep as DetailsEffects } from '../details/steps/search-effects.step';
import type { GeneratorStep } from './generator.utils';
import { bookOptions } from './book-workflow.test-utils';

const options = {
  ...bookOptions,
  createRequestName: 'CreateBookRequest',
  createResponseName: 'CreateBookResponse',
};

describe('given a search page whose files were removed', () => {
  it.each<[string, GeneratorStep<typeof options>]>([
    ['create/update effects', new CreateEffects()],
    ['create/update effects spec', new CreateEffectsSpec()],
    ['delete effects', new DeleteEffects()],
    ['delete effects spec', new DeleteEffectsSpec()],
    ['details effects', new DetailsEffects()],
  ])(
    'when the %s step runs, then it reports the missing file',
    (_name, step) => {
      const tree: Tree = createTreeWithEmptyWorkspace();

      const run = () => step.process(tree, options);

      expect(run).toThrow(GeneratorStepError);
    }
  );

  it.each<[string, GeneratorStep<typeof options>]>([
    ['create/update component spec', new CreateTests()],
    ['delete component spec', new DeleteTests()],
  ])('when the %s step runs, then it names the missing spec', (_name, step) => {
    const tree: Tree = createTreeWithEmptyWorkspace();

    const run = () => step.process(tree, options);

    expect(run).toThrow('Missing spec: src/app/books/pages/book-search/');
  });
});
