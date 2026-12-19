import dotenv from 'dotenv'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const findProjectRoot = (directory: string): string => {
  let currentDirectory = directory

  while (true) {
    try {
      const packageJson = JSON.parse(
        readFileSync(resolve(currentDirectory, 'package.json'), 'utf8')
      ) as { workspaces?: string[] }

      if (
        Array.isArray(packageJson.workspaces) &&
        packageJson.workspaces.includes('HRMS-Server') &&
        packageJson.workspaces.includes('HRMS-Ui')
      ) {
        return currentDirectory
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error
      }
    }

    const parentDirectory = dirname(currentDirectory)
    if (parentDirectory === currentDirectory) {
      return process.cwd()
    }

    currentDirectory = parentDirectory
  }
}

const projectRoot = findProjectRoot(dirname(fileURLToPath(import.meta.url)))

dotenv.config({
  path: resolve(projectRoot, '.env'),
  override: false
})
