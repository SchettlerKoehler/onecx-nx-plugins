/** @jest-environment node */
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import presetGenerator from '../../preset/generator';

describe('standalone shell', () => {
  it('generates the stylesheet referenced by its component', async () => {
    const tree = createTreeWithEmptyWorkspace({ formatter: 'prettier' });
    await presetGenerator(tree, { name: 'example', flavor: 'standalone-ngrx' });

    const component = tree.read('src/app/app.component.ts', 'utf8');
    expect(component).toContain("'./app.component.scss'");
    expect(tree.exists('src/app/app.component.scss')).toBe(true);
  }, 300000);
});
