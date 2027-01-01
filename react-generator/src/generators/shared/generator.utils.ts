import { Tree } from '@nx/devkit';
import ora = require('ora');
import { GeneratorStepError } from '@onecx/generator-utils';

export { GeneratorStepError } from '@onecx/generator-utils';

export interface GeneratorStep<T> {
  process(tree: Tree, options: T): void | Promise<void>;
  getTitle(): string;
  isApplicable?(options: T): boolean;
}

/** Runs the steps of a generator and reports the ones that could not finish. */
export class GeneratorProcessor<T> {
  private steps: GeneratorStep<T>[] = [];

  addStep(step: GeneratorStep<T>) {
    this.steps.push(step);
  }

  async run(tree: Tree, options: T, spinner: ora.Ora) {
    const errors: GeneratorStepError[] = [];
    for (const step of this.steps) {
      if (step.isApplicable && !step.isApplicable(options)) {
        continue;
      }
      spinner.info(step.getTitle().trimEnd());
      try {
        await step.process(tree, options);
      } catch (error) {
        if (!(error instanceof GeneratorStepError)) {
          throw error;
        }
        errors.push(error);
      }
    }
    printErrors(errors, spinner);
  }

  static getServiceName(name: string): string {
    return name + 'Api';
  }
}

function printErrors(errors: GeneratorStepError[], spinner: ora.Ora) {
  if (errors.length === 0) return;
  spinner.fail('Some errors occurred during generation:');
  errors.forEach((error) => console.error(error.message));
}
