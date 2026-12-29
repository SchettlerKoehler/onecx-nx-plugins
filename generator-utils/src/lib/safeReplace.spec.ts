import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { GeneratorStepError } from './errors';
import { safeReplace } from './safeReplace';

describe('safeReplace', () => {
  it('should replace text in a file', () => {
    const tree = createTreeWithEmptyWorkspace();

    tree.write('test.txt', 'hello world');

    safeReplace('replace world', 'test.txt', 'world', 'nx', tree);

    expect(tree.read('test.txt', 'utf8')).toBe('hello nx');
  });

  it('should replace using regex', () => {
    const tree = createTreeWithEmptyWorkspace();

    tree.write('test.txt', 'hello world');

    safeReplace('replace world', 'test.txt', /world/, 'nx', tree);

    expect(tree.read('test.txt', 'utf8')).toBe('hello nx');
  });

  it('should perform multiple replacements', () => {
    const tree = createTreeWithEmptyWorkspace();

    tree.write('test.txt', 'hello world');

    safeReplace(
      'multiple replacements',
      'test.txt',
      ['hello', 'world'],
      ['hi', 'nx'],
      tree
    );

    expect(tree.read('test.txt', 'utf8')).toBe('hi nx');
  });

  it('should throw when file does not exist', () => {
    const tree = createTreeWithEmptyWorkspace();

    expect(() =>
      safeReplace('replace text', 'missing.txt', 'a', 'b', tree)
    ).toThrow(GeneratorStepError);
  });
});

describe('given a pattern that is not in the file', () => {
  it.each([
    ['text.ts', 'absent', '// Generator Failure occurred!'],
    ['page.html', /absent/, '<!--\nGenerator Failure occurred!'],
  ])(
    'when %s is edited, then the failure is noted in the file and logged',
    (file, find, header) => {
      const tree = createTreeWithEmptyWorkspace();
      tree.write(file, 'content');
      const error = jest.spyOn(console, 'error').mockImplementation();

      safeReplace('add a thing', file, find, 'thing', tree);

      expect(tree.read(file, 'utf8')).toContain(header);
      expect(error).toHaveBeenCalledWith(expect.stringContaining(file));
      error.mockRestore();
    }
  );
});
