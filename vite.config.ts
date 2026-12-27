import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Keep the cached 3D renderer separate from app edits.
    rollupOptions: {output: {manualChunks(id) {
      if (id.includes('/node_modules/three/')) return 'three'
    }}},
  }
})
