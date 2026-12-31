import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The dev entry is `game.html` because the repository root `index.html` is the
 * built production page served directly by GitHub Pages (`main` / root).
 * Rewrite `/` and `/index.html` to the dev entry so `npm run dev`,
 * Playwright and the visual QA scripts keep using http://localhost:5173/.
 */
function devEntryRewrite(): Plugin {
  return {
    name: 'dev-entry-rewrite',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (!req.url) return next();
        const [path, query] = req.url.split('?');
        if (path === '/' || path === '/index.html') {
          req.url = `/game.html${query ? `?${query}` : ''}`;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devEntryRewrite()],
  base: './',
  server: { port: 5173, host: '0.0.0.0' },
  preview: { port: 4173, host: '0.0.0.0' },
  optimizeDeps: {
    // Do not crawl the built root `index.html` (it points at hashed assets);
    // only scan the real dev entry.
    entries: ['game.html'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      input: fileURLToPath(new URL('./game.html', import.meta.url)),
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
