import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

function simDiskStoragePlugin(): Plugin {
  const dataDir = path.resolve(import.meta.dirname || '.', 'data');
  const dbFilePath = path.join(dataDir, 'sim_database.json');
  const supaCfgPath = path.join(dataDir, 'sim_supabase_config.json');

  return {
    name: 'sim-disk-storage-plugin',
    configureServer(server) {
      // Konfigurasi Supabase terpusat di sisi server (diatur sekali oleh Admin, berlaku untuk semua pengguna)
      server.middlewares.use('/api/sim-supabase-config', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (fs.existsSync(supaCfgPath)) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(fs.readFileSync(supaCfgPath, 'utf-8'));
              return;
            }
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            res.end(JSON.stringify({ exists: false }));
          } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'Failed reading supabase config' }));
          }
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body || '{}');
              if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
              }
              if (parsed.reset === true) {
                if (fs.existsSync(supaCfgPath)) {
                  fs.unlinkSync(supaCfgPath);
                }
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, reset: true }));
                return;
              }
              const payload = {
                exists: true,
                url: String(parsed.url || '').trim(),
                anonKey: String(parsed.anonKey || '').trim(),
                enabled: parsed.enabled !== false,
                updatedAt: new Date().toISOString(),
              };
              fs.writeFileSync(supaCfgPath, JSON.stringify(payload, null, 2), 'utf-8');
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, updatedAt: payload.updatedAt }));
            } catch {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: 'Failed writing supabase config' }));
            }
          });
          return;
        }

        next();
      });

      server.middlewares.use('/api/sim-db', (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (fs.existsSync(dbFilePath)) {
              const content = fs.readFileSync(dbFilePath, 'utf-8');
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(content);
              return;
            }
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            res.end(JSON.stringify({ exists: false }));
          } catch (err) {
            console.error('Failed reading sim_database.json:', err);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'Failed to read database file' }));
          }
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
              }
              let currentData: Record<string, unknown> = {};
              if (fs.existsSync(dbFilePath)) {
                try {
                  currentData = JSON.parse(fs.readFileSync(dbFilePath, 'utf-8'));
                } catch {
                  currentData = {};
                }
              }
              const merged = {
                ...currentData,
                ...parsed,
                exists: true,
                updatedAt: new Date().toISOString(),
              };
              fs.writeFileSync(dbFilePath, JSON.stringify(merged, null, 2), 'utf-8');
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify({ ok: true, updatedAt: merged.updatedAt }));
            } catch (err) {
              console.error('Failed writing sim_database.json:', err);
              res.statusCode = 500;
              res.end(JSON.stringify({ error: 'Failed to write database file' }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), simDiskStoragePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || '.', '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Ignore data/ directory so saving sim_database.json does not trigger page reload.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/data/**'],
            },
    },
  };
});
