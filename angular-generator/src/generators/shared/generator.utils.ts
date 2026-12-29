import { Tree } from '@nx/devkit';
import ora = require('ora');
import { GeneratorStepError } from '@onecx/generator-utils';

export { GeneratorStepError } from '@onecx/generator-utils';

export interface GeneratorStep<T> {
  process(tree: Tree, options: T): void;
  getTitle(): string;
}

export class GeneratorProcessor<T> {
  private steps: GeneratorStep<T>[] = [];

  addStep(step: GeneratorStep<T>) {
    this.steps.push(step);
  }

  /**
   * Runs the steps in order. A `GeneratorStepError` is reported and the next
   * step still runs unless the error stops the execution. Any other error is a
   * defect and reaches the caller.
   */
  async run(tree: Tree, options: T, spinner?: ora.Ora): Promise<void> {
    for (const step of this.steps) {
      spinner?.info(step.getTitle().trimEnd());
      try {
        step.process(tree, options);
      } catch (error) {
        if (!(error instanceof GeneratorStepError)) throw error;
        console.error(`${step.getTitle()} failed: ${error.message}`);
        if (error.errorParameters.stopExecution) return;
      }
    }
  }

  static getServiceName(name: string): string {
    return name + 'APIService';
  }
}
