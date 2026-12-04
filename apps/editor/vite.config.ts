import { artAssets } from '../../vite.art.ts'
import { defineConfig } from 'vite'

export default defineConfig({
  appType: 'mpa',
  plugins: [artAssets()],
  publicDir: false,
  build: { assetsInlineLimit: 0 },
})
