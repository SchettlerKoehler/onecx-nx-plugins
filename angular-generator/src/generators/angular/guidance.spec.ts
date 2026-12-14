/** @jest-environment node */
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
  }, 60000);
});
