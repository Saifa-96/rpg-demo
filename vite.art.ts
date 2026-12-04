import { normalizePath, type Plugin } from 'vite'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import tsconfig from './tsconfig.json' with { type: 'json' }

// Vite glob keys are relative to the app root, even when the pattern uses an alias.
export function artAssets(): Plugin {
  const [pattern] = tsconfig.compilerOptions.paths['@art/*']
  const directory = fileURLToPath(new URL(pattern.slice(0, -1), import.meta.url))
  return {
    name: 'workspace-art',
    config(config) {
      const path = normalizePath(relative(resolve(config.root ?? '.'), directory))
      const prefix = path.startsWith('../') ? path : '/' + path
      return {
        resolve: { tsconfigPaths: true },
        define: { 'import.meta.env.ART_GLOB_ROOT': JSON.stringify(prefix + '/') },
      }
    },
  }
}
