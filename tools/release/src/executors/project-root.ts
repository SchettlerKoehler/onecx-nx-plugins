import { ExecutorContext } from '@nx/devkit'

export function getProjectRoot(context: ExecutorContext): string {
  return context.projectsConfigurations.projects[context.projectName].root
}
