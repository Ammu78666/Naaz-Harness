import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = 'http://127.0.0.1:4317';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        configure(proxy) {
          proxy.on('error', (error, request, response) => {
            if (response.headersSent || response.destroyed) return;
            response.writeHead(503, { 'content-type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify({
              error: 'Naaz API is unavailable. The server did not accept the request at 127.0.0.1:4317.',
              detail: error.message,
              path: request.url
            }));
          });
        }
      },
      '/health': {
        target: apiTarget,
        configure(proxy) {
          proxy.on('error', (error, request, response) => {
            if (response.headersSent || response.destroyed) return;
            response.writeHead(503, { 'content-type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify({ error: 'Naaz server is not ready.', detail: error.message, path: request.url }));
          });
        }
      },
      '/ws': { target: 'ws://127.0.0.1:4317', ws: true }
    }
  }
});
