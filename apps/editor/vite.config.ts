import { artAssets } from '../../vite.art.ts'
import { defineConfig } from 'vite'
import { editorRoomFiles } from './room-files.ts'

export default defineConfig({
  appType: 'mpa',
  plugins: [artAssets(), editorRoomFiles()],
  publicDir: false,
  build: { assetsInlineLimit: 0 },
})
