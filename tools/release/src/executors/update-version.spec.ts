import { ExecutorContext } from '@nx/devkit'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import updateVersion from './update-version'

describe('updateVersion', () => {
  let projectRoot: string
  const originalVersion = process.env.VERSION

  beforeEach(() => {
    projectRoot = mkdtempSync(join(tmpdir(), 'release-'))
  })

  afterEach(() => {
    process.env.VERSION = originalVersion
    rmSync(projectRoot, { recursive: true, force: true })
  })

  it('writes VERSION into the package.json of the released project only', () => {
    const packageJsonPath = join(projectRoot, 'package.json')
    writeFileSync(packageJsonPath, JSON.stringify({ name: '@onecx/lib', version: '1.0.0' }))
    process.env.VERSION = '2.0.0'

    updateVersion({
      projectName: 'lib',
      projectsConfigurations: { version: 2, projects: { lib: { root: projectRoot } } },
    } as unknown as ExecutorContext)

    expect(JSON.parse(readFileSync(packageJsonPath, 'utf-8'))).toEqual({ name: '@onecx/lib', version: '2.0.0' })
  })
})
