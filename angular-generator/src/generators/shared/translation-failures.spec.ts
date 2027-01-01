import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { GeneralTranslationsStep as DetailsTranslations } from '../details/steps/general-translations.step';
import { GeneralTranslationsStep as SearchTranslations } from '../search/steps/general-translations.step';
import { searchOptions } from './generator-failures.test-utils';

const tree = () => createTreeWithEmptyWorkspace();

describe('given a language file that cannot be merged', () => {
  let error: jest.SpyInstance;
  let log: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('when details translations are added, then the error is logged and the run continues', () => {
    const workspace = tree();
    workspace.write('src/assets/i18n/en.json', 'null');

    new DetailsTranslations().process(workspace, {
      ...searchOptions('books', 'Book'),
      editMode: false,
      allowDelete: false,
    });

    expect(error).toHaveBeenCalledWith(expect.any(TypeError));
  });

  it('when search translations are added, then the error is logged and the run continues', () => {
    const workspace = tree();
    workspace.write('src/assets/i18n/en.json', '{');

    new SearchTranslations().process(workspace, searchOptions('books', 'Book'));

    expect(log).toHaveBeenCalledWith(expect.any(Error));
  });
});
