import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { readYaml, updateYaml, writeYaml } from '../index';

describe('given a YAML file in the tree', () => {
  it('when it is updated, then the updater result is written back', () => {
    const tree = createTreeWithEmptyWorkspace();
    writeYaml(tree, 'values.yaml', { replicas: 1 });

    updateYaml<{ replicas: number }>(tree, 'values.yaml', (values) => ({
      replicas: values.replicas + 1,
    }));

    expect(readYaml(tree, 'values.yaml')).toEqual({ replicas: 2 });
  });

  it('when it does not parse, then the file is named in the error', () => {
    const tree = createTreeWithEmptyWorkspace();
    tree.write('broken.yaml', 'a: [');

    expect(() => readYaml(tree, 'broken.yaml')).toThrow(
      'Cannot parse broken.yaml'
    );
  });
});

describe('given no file', () => {
  it('when it is read, then the path is named in the error', () => {
    const tree = createTreeWithEmptyWorkspace();

    expect(() => readYaml(tree, 'absent.yaml')).toThrow(
      'Cannot find absent.yaml'
    );
  });
});
