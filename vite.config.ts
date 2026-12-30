import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works from any folder or sub-path.
  base: './',
  plugins: [react()],
  build: { target: ['es2022', 'safari16'], chunkSizeWarningLimit: 1100 },
  server: { port: 5190 },
  preview: { port: 5191 },
});
