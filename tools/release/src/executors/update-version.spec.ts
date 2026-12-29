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
    if (originalVersion === undefined) {
      delete process.env.VERSION
    } else {
      process.env.VERSION = originalVersion
    }
    rmSync(projectRoot, { recursive: true, force: true })
  })

  const context = () =>
    ({
      projectName: 'lib',
      projectsConfigurations: { version: 2, projects: { lib: { root: projectRoot } } },
    }) as unknown as ExecutorContext

  it('writes VERSION into the package.json of the released project only', () => {
    const packageJsonPath = join(projectRoot, 'package.json')
    writeFileSync(packageJsonPath, JSON.stringify({ name: '@onecx/lib', version: '1.0.0' }))
    process.env.VERSION = '2.0.0'

    updateVersion(context())

    expect(JSON.parse(readFileSync(packageJsonPath, 'utf-8'))).toEqual({ name: '@onecx/lib', version: '2.0.0' })
  })

  it('throws and leaves package.json unchanged when VERSION is unset', () => {
    const packageJsonPath = join(projectRoot, 'package.json')
    const original = JSON.stringify({ name: '@onecx/lib', version: '1.0.0' })
    writeFileSync(packageJsonPath, original)
    delete process.env.VERSION

    expect(() => updateVersion(context())).toThrow('VERSION')

    expect(readFileSync(packageJsonPath, 'utf-8')).toBe(original)
  })
})
