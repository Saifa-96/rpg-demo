import { artAssets } from '../../vite.art.ts'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

export default defineConfig(({ command, mode }) => ({
  appType: 'mpa',
  publicDir: false,
  plugins: [artAssets(), {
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
    outDir: mode === 'demo' ? '../../dist-demo' : '../../dist',
    emptyOutDir: true,
  },
  define: { __PLAYABLE_DEMO__: command === 'serve' || mode === 'demo' },
}))
