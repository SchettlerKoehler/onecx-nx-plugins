/** @jest-environment node */
import { readJson } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import angularGenerator from './generator';

describe('Angular agent guidance', () => {
  it('given an Angular app, when generated, then it includes testing and clean-code guidance', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await angularGenerator(tree, { name: 'example' });

    expect(tree.read('AGENTS.md', 'utf8')).toContain(
      'Mock collaborators and external modules, not the unit under test'
    );
    expect(tree.read('AGENTS.md', 'utf8')).toContain(
      'onecx-guardrail" --staged'
    );
    expect(tree.exists('.github/copilot-instructions.md')).toBe(false);
  }, 300000);

  it('given an Angular app, when generated, then completion names commands the app defines', async () => {
    const tree = createTreeWithEmptyWorkspace();

    await angularGenerator(tree, { name: 'example' });

    const guidance = tree.read('AGENTS.md', 'utf8') ?? '';
    const commands = [...guidance.matchAll(/^\d\. `npm run ([\w:]+)`/gm)].map(
      (match) => match[1]
    );
    const { scripts } = readJson(tree, 'package.json');
    expect(commands).toEqual([
      'apigen',
      'lint',
      'prettier',
      'test:ci',
      'build',
    ]);
    expect(Object.keys(scripts)).toEqual(expect.arrayContaining(commands));
    expect(guidance).toContain('`*.test.tsx`');
  }, 300000);
});
