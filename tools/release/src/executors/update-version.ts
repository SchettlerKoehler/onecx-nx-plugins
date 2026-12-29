import { ExecutorContext } from '@nx/devkit'
import { readFileSync, writeFileSync } from 'fs'
import { getProjectRoot } from './project-root'

/** Writes the VERSION environment variable into the package.json of the released project. */
export default function updateVersion(context: ExecutorContext): void {
  const version = process.env.VERSION
  if (!version) {
    throw new Error('The VERSION environment variable must be set to release a library.')
  }
  const packageJsonPath = `${getProjectRoot(context)}/package.json`
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
  packageJson.version = version
  writeFileSync(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`)
}
