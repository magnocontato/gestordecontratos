import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// Carrega as variáveis de ambiente do arquivo .env.prod
dotenv.config({ path: '.env.prod' });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

// Importação dinâmica dos handlers do Vercel
const handlers: Record<string, string> = {
  '/api/health': './api/health.ts',
  '/api/notifications/check-now': './api/notifications/check-now.ts',
  '/api/notifications/send-bmm-alert': './api/notifications/send-bmm-alert.ts',
  '/api/notifications/test-smtp': './api/notifications/test-smtp.ts',
  '/api/admin/reset-password': './api/admin/reset-password.ts'
};

// Mapeamento das rotas
Object.entries(handlers).forEach(([route, filePath]) => {
  app.all(route, async (req, res) => {
    try {
      const module = await import(filePath);
      const handler = module.default;
      if (typeof handler === 'function') {
        await handler(req, res);
      } else {
        throw new Error(`Handler para ${route} não exporta uma função default.`);
      }
    } catch (error: any) {
      console.error(`Erro na rota ${route}:`, error);
      res.status(500).json({ error: error.message });
    }
  });
});

if (process.env.NODE_ENV === 'production') {
  // Serve os arquivos estáticos do build do React (Vite)
  const distPath = path.join(__dirname, 'dist');
  app.use(express.static(distPath));

  // Redireciona todas as outras rotas para o index.html (SPA)
  // Express 5 wildcard requires a name or specific pattern
  app.get('*all', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  // Em desenvolvimento, usa o middleware do Vite
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { 
      middlewareMode: true,
      hmr: false,
      ws: false
    },
    appType: 'spa'
  });
  app.use(vite.middlewares);
}

app.listen(port, () => {
  console.log(`🚀 Servidor rodando na porta ${port} (${process.env.NODE_ENV || 'development'})`);
});
