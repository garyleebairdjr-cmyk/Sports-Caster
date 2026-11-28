import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

const ALLOWED_HOSTS = /(^|\.)(espn\.com|espncdn\.com|wikipedia\.org|githubusercontent\.com|api\.github\.com)$/;

/**
 * Dev-only CORS proxy: some ESPN endpoints omit CORS headers. The packaged
 * app uses Tauri's native HTTP client instead, so this never ships.
 */
function devProxy(): Plugin {
  return {
    name: 'sportscaster-dev-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__proxy', async (req, res) => {
        try {
          const target = new URL(new URL(req.url ?? '', 'http://x').searchParams.get('url') ?? '');
          if (target.protocol !== 'https:' || !ALLOWED_HOSTS.test(target.hostname)) {
            res.statusCode = 400;
            res.end('Host not allowed');
            return;
          }
          const r = await fetch(target, { headers: { Accept: 'application/json', 'User-Agent': 'SportsCaster/1.0 (dev)' } });
          res.statusCode = r.status;
          res.setHeader('Content-Type', r.headers.get('content-type') ?? 'application/json');
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
          res.statusCode = 502;
          res.end(String(e));
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devProxy()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
