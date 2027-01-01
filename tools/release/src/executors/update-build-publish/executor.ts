import { exec } from 'child_process'
import { promisify } from 'util'
import { ExecutorContext } from '@nx/devkit'
import npmPublish from '../npm-publish/executor'
import updateVersion from '../update-version'
import { UpdateBuildPublishExecutorOptions } from './schema'

/**
 * Sets the library version, builds the library with the configured target and publishes it.
 *
 * @param options Configuration options that can be passed to the executor (defined in schema.json)
 * @param context Context that the executor is running in --> provided automatically by nx
 * @returns A promise that resolves to an object with a success indicator
 */
export default async function updateBuildPublishExecutor(
  options: UpdateBuildPublishExecutorOptions,
  context: ExecutorContext
): Promise<{ success: boolean }> {
  const buildCommand = `nx ${options.buildTarget} --project ${context.projectName}`

  console.info(`Releasing library ${context.projectName}. Building with command:`)
  console.info(`  ${buildCommand}`)
  console.info()

  // Updates version in package.json based on the VERSION environment variable
  updateVersion(context)

  // Builds the project using the specified build target (defaults to build)
  // The specified target must be defined in the project.json file of the respective library
  const { stdout: buildOutput, stderr } = await promisify(exec)(buildCommand)

  if (buildOutput) {
    console.log(buildOutput)
  }

  if (stderr) {
    // stderr does not result in a script interruption here because @nx/angular:package seems to wrongfully output normal logs as stderr in some cases
    // --> led to the wrongful early termination of our script
    // Instead we rely on exceptions that are being thrown by subprocesses to interrupt the script execution
    console.log('stderr', stderr)
  }

  // Publish the package to npm using additional configuration values from environment variables
  await npmPublish({}, context)

  // We can always return success from executor, because exceptions in commands leads to script interruption
  return { success: true }
}
