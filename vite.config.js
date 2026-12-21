import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds the React Three Fiber scene into one ES module the plain HTML pages import:
//   import { mountScene } from '/build/scene.js'
export default defineConfig({
  plugins: [react()],
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: 'public/build',
    emptyOutDir: true,
    lib: { entry: 'src/scene.jsx', formats: ['es'], fileName: () => 'scene.js' },
    rolldownOptions: { output: { codeSplitting: false } },
    chunkSizeWarningLimit: 4000,
  },
});
