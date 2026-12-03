import { defineConfig } from 'vite'

export default defineConfig(({ command, mode }) => ({
  appType: 'mpa',
  publicDir: false,
  build: { assetsInlineLimit: 0 },
  define: { __PLAYABLE_DEMO__: command === 'serve' || mode === 'demo' },
}))
