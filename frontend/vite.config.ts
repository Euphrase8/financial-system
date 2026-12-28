import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { ocrFiles } from './ocr-files';

export default defineConfig(({ mode }) => {
  // Optional, in frontend/.env.local, for a computer where the usual ports are taken.
  const local = loadEnv(mode, '.', 'DEV_');
  return {
    plugins: [react(), tailwindcss(), ocrFiles()],
    resolve: { tsconfigPaths: true },
    server: {
      port: Number(local.DEV_PORT ?? 5173),
      strictPort: true,
      proxy: { '/api': local.DEV_API ?? 'http://localhost:8080' },
    },
    test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' },
  };
});
