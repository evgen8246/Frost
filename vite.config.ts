import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const entries = ['index.html', 'tray.html']

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: { rollupOptions: { input: entries } },
  optimizeDeps: { entries },
  server: { port: 1420, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'] }
})
