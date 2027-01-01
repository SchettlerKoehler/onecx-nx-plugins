import { execSync } from 'child_process'
import { ExecutorContext } from '@nx/devkit'

import { getProjectRoot } from '../project-root'

import { NpmPublishExecutorSchema } from './schema'

export default async function npmPublish(options: NpmPublishExecutorSchema, context: ExecutorContext) {
  const sourceRoot = `./dist/${getProjectRoot(context)}`
  const channel: string = process.env.CHANNEL || 'latest'  
  execSync(`cd ${sourceRoot} && npm publish --tag=${channel}`)
  return {
    success: true,
  }
}
