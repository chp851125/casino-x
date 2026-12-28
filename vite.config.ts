import {defineConfig} from 'vite'

export default defineConfig({
  base: '/casino-x/',
  build: {target: 'es2022', chunkSizeWarningLimit: 2000}
})
