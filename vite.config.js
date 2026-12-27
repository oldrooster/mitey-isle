import { defineConfig } from 'vite';
// relative base: the build works from any folder (GitHub Pages project sites included)
export default defineConfig({ base: './', build: { target: 'es2021', chunkSizeWarningLimit: 1500 }, worker: { format: 'es' } });
