import { artAssets } from '../../vite.art.ts'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const playableOutputs = new Map([
  ['demo', '../../dist-demo'],
  ['desktop', '../../dist-desktop'],
])

export default defineConfig(({ command, mode }) => ({
  appType: 'mpa',
  publicDir: false,
  plugins: [artAssets(), command === 'build' && mode === 'desktop' && viteSingleFile(), {
    name: 'local-art-urls',
    configureServer(server) {
      // Local review tools compare these original PNGs with the in-game textures.
      const root = searchForWorkspaceRoot(server.config.root)
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith('/art/')) req.url = '/@fs/' + root + req.url
        next()
      })
    },
  }],
  build: {
    assetsInlineLimit: 0,
    outDir: playableOutputs.get(mode) ?? '../../dist',
    emptyOutDir: true,
  },
  define: { __PLAYABLE_DEMO__: command === 'serve' || playableOutputs.has(mode) },
}))
