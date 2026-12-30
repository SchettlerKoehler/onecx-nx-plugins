import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { GeneratorProcessor, GeneratorStepError } from './generator.utils';

function step(title: string, run: () => void) {
  return { getTitle: () => title, process: jest.fn(run) };
}

describe('given a step that reports a generator error', () => {
  let error: jest.SpyInstance;

  beforeEach(() => {
    error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => error.mockRestore());

  it.each([
    ['continues', false, 1],
    ['stops', true, 0],
  ])(
    'when the error %s the execution, then the next step runs accordingly',
    async (_name, stopExecution, nextRuns) => {
      const next = step('next', () => undefined);
      const processor = new GeneratorProcessor();
      processor.addStep(
        step('failing', () => {
          throw new GeneratorStepError('broken', { stopExecution });
        })
      );
      processor.addStep(next);

      await processor.run(createTreeWithEmptyWorkspace(), {});

      expect(error).toHaveBeenCalledWith('failing failed: broken');
      expect(next.process).toHaveBeenCalledTimes(nextRuns);
    }
  );

  it('when a step fails with a defect, then the error reaches the caller', async () => {
    const processor = new GeneratorProcessor();
    processor.addStep(
      step('failing', () => {
        throw new TypeError('defect');
      })
    );

    const run = processor.run(createTreeWithEmptyWorkspace(), {});

    await expect(run).rejects.toThrow('defect');
  });
});
