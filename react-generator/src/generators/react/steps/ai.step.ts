import { Tree, generateFiles, joinPathFragments } from '@nx/devkit';
import { GeneratorStep } from '../../shared/generator.utils';
import { ReactGeneratorSchema } from '../schema';

export class AIStep implements GeneratorStep<ReactGeneratorSchema> {
  process(tree: Tree, options: ReactGeneratorSchema): void {
    const directory =
      options.aiTool === 'copilot' ? '../files-ai-copilot' : '../files-ai-none';
    generateFiles(tree, joinPathFragments(__dirname, directory), '.', {
      ...options,
    });
    if (options.aiTool === 'copilot') {
      this.removeUnusedStyleRule(tree, options.styles);
    }
  }

  private removeUnusedStyleRule(tree: Tree, styles: string): void {
    if (styles === 'tailwind') {
      tree.delete(
        '.github/instructions/frontend-styling-primeflex.instructions.md'
      );
    } else {
      tree.delete(
        '.github/instructions/frontend-styling-tailwind.instructions.md'
      );
    }
  }

  getTitle(): string {
    return 'Adding AI agent configuration files';
  }
}
