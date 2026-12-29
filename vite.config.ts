import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// On Vercel, the files of api/ are server functions. This runs the same files
// in `npm run dev`, with the values of .env.local.
const localApi = (env: Record<string, string>): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    Object.assign(process.env, env);
    server.middlewares.use('/api', async (req, res) => {
      const stop = new AbortController();
      res.on('close', () => stop.abort());
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      try {
        const name = /^\/([\w-]+)/.exec(req.url || '')?.[1];
        const { default: handler } = await server.ssrLoadModule(`/api/${name}.ts`);
        const out: Response = await handler(new Request(`http://${req.headers.host}${req.originalUrl}`, {
          method: req.method, headers: req.headers as Record<string, string>, signal: stop.signal, body: chunks.length ? Buffer.concat(chunks) : undefined,
        }));
        res.writeHead(out.status, Object.fromEntries(out.headers));
        if (out.body) for await (const c of out.body as any) res.write(c);
      } catch (e: any) { console.error('[api]', e?.message || e); if (!res.headersSent) res.statusCode = 500; }
      res.end();
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: { port: 3000, host: '0.0.0.0' },
    plugins: [react(), localApi(env)],
    // Values written here end up in the public code of the site: never a key.
    // Secrets are read by the functions of api/ only.
    define: {
      // Google Drive/Docs client id: public by design.
      'process.env.GOOGLE_CLIENT_ID': JSON.stringify(env.GOOGLE_CLIENT_ID || ''),
    },
    resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  };
});
