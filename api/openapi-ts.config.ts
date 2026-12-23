import { defineConfig } from '@hey-api/openapi-ts'

// Typed client for the frontend. Lives here because the generator needs the
// TypeScript 6 compiler API, while the frontend uses TypeScript 7.
export default defineConfig({
  input: './generated/openapi.yaml',
  output: '../frontend/src/api/generated',
  plugins: ['@hey-api/client-fetch'],
})
