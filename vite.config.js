import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' lets the built site run from any folder (or be opened from a zip).
export default defineConfig({
  base: './',
  plugins: [react()],
})
