import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  appType: 'mpa',
  publicDir: false,
  define: { __LOCAL_BASELINE__: command === 'serve' },
}))
