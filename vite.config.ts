import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 1420, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'] }
})
