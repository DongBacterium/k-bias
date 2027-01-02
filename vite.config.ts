import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: ['chrome80', 'safari14'], assetsInlineLimit: 2048 },
})
