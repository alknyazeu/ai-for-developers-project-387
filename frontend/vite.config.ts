import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const backendUrl = process.env.BACKEND_URL ?? 'http://localhost:8080'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': backendUrl,
    },
  },
  test: {
    environment: 'jsdom',
    // West of UTC, where a careless date conversion shows the previous day (ADR-0006).
    env: { TZ: 'Pacific/Honolulu' },
    setupFiles: ['./src/test/setup.ts'],
  },
})
