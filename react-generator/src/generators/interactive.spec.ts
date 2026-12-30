/** @jest-environment node */
import { readJson, Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { prompt } from 'enquirer';
import { parse } from 'yaml';

import detailsGenerator from './detail/generator';
import featureGenerator from './feature/generator';
import pageGenerator from './page/generator';
import preCommitValidationGenerator from './pre-commit-validation/generator';
import reactGenerator from './react/generator';
import searchGenerator from './search/generator';

jest.mock('enquirer', () => ({ prompt: jest.fn() }));

interface Question {
  name: string;
  initial?: unknown;
}

const argv = process.argv;
/** Answers each question by its name; unnamed questions keep their default. */
function answer(answers: Record<string, unknown> = {}) {
  jest.mocked(prompt).mockImplementation((async (question: Question) => ({
    [question.name]: answers[question.name] ?? question.initial,
  })) as never);
}
const asked = () =>
  jest
    .mocked(prompt)
    .mock.calls.map(([question]) => (question as Question).name);

async function createApp(): Promise<Tree> {
  process.argv = ['node', 'nx', '--non-interactive'];
  const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
  await reactGenerator(tree, { name: 'shop' });
  await featureGenerator(tree, { name: 'book' } as never);
  process.argv = ['node', 'nx'];
  return tree;
}

const schemas = (tree: Tree) =>
  parse(tree.read('src/assets/api/openapi-bff.yaml', 'utf8')).components
    .schemas;

beforeEach(() => {
  jest.mocked(prompt).mockReset();
  process.argv = ['node', 'nx'];
});
afterAll(() => {
  process.argv = argv;
});

describe('interactive generators', () => {
  it('given custom naming is chosen, when the resource is named, then the contract uses that name', async () => {
    const tree = await createApp();
    answer({ customizeNamingForAPI: true, resource: 'Novel', adapt: false });

    await featureGenerator(tree, { name: 'story' } as never);

    expect(schemas(tree)).toHaveProperty('Novel');
  });

  it('given custom naming is declined, when a feature is added, then nothing else is asked', async () => {
    const tree = await createApp();
    answer();

    await featureGenerator(tree, { name: 'story' } as never);

    expect(asked()).toEqual(['customizeNamingForAPI']);
    expect(schemas(tree)).toHaveProperty('Story');
  });

  it('given the summary is adapted, when the inputs are edited, then the edited values apply', async () => {
    const tree = await createApp();
    const edited = {
      resource: 'Novel',
      getResponseName: 'GetNovelResponse',
      editMode: 'yes',
      updateRequestName: 'UpdateNovelRequest',
      updateResponseName: 'UpdateNovelResponse',
      allowDelete: 'no',
    };
    answer({ data: edited });
    jest
      .mocked(prompt)
      .mockResolvedValueOnce({ customizeNamingForAPI: false })
      .mockResolvedValueOnce({ editMode: false })
      .mockResolvedValueOnce({ allowDelete: true })
      .mockResolvedValueOnce({ adapt: true });

    await detailsGenerator(tree, { featureName: 'book' } as never);

    const paths = parse(
      tree.read('src/assets/api/openapi-bff.yaml', 'utf8')
    ).paths;
    expect(Object.keys(paths['/novels/{id}'])).toEqual(['get', 'put']);
  });

  it('given something else than yes or no is typed into the summary, when it is submitted, then it is rejected', async () => {
    const tree = await createApp();
    answer({ adapt: true, data: { editMode: 'maybe', allowDelete: 'no' } });

    const generation = detailsGenerator(tree, { featureName: 'book' } as never);

    await expect(generation).rejects.toThrow('yes, no, true or false');
  });

  it('given custom naming, when details are added with edit mode, then the update names are asked for', async () => {
    const tree = await createApp();
    answer({
      customizeNamingForAPI: true,
      editMode: true,
      updateRequestName: 'ChangeBook',
    });

    await detailsGenerator(tree, { featureName: 'book' } as never);

    expect(asked()).toEqual(expect.arrayContaining(['updateResponseName']));
    expect(schemas(tree)).toHaveProperty('ChangeBook');
  });

  it('given custom naming, when a search is added, then its request and response names are asked for', async () => {
    const tree = await createApp();
    answer({ customizeNamingForAPI: true, searchRequestName: 'FindBooks' });

    await searchGenerator(tree, { featureName: 'book' } as never);

    expect(schemas(tree)).toHaveProperty('FindBooks');
    expect(schemas(tree)).toHaveProperty('SearchBookResponse');
  });

  it('given every default is accepted, when pre-commit validation is added, then all checks are installed', async () => {
    const tree = await createApp();
    answer();

    await preCommitValidationGenerator(tree, {});

    expect(tree.exists('.husky/commit-msg')).toBe(true);
    expect(tree.read('.husky/pre-commit', 'utf8')).toContain('secrets:check');
  });

  it('given an option on the command line, when a page is added, then it is not asked for', async () => {
    const tree = await createApp();
    process.argv = ['node', 'nx', '--pageName', 'Summary'];
    answer({ adapt: false });

    await pageGenerator(tree, { featureName: 'book' } as never);

    expect(asked()).toEqual(['pageTitle', 'adapt']);
    expect(tree.exists('src/pages/book/summary/summary.page.tsx')).toBe(true);
  });

  it('given a style is chosen at the prompt, when the app is generated, then it is used', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    answer({ styles: 'tailwind' });

    await reactGenerator(tree, { name: 'shop' });

    expect(readJson(tree, 'package.json').devDependencies).toHaveProperty(
      'tailwindcss'
    );
  });
});
