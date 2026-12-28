import { createReadStream, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * The program that reads receipts, served by the app itself so no photo or request goes
 * to another company. Only the versions that a browser can choose are included.
 */
const files: Record<string, string> = {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  'eng.traineddata.gz': 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
};

export const ocrFiles = (): Plugin => ({
  name: 'ocr-files',
  configureServer(server) {
    server.middlewares.use('/ocr', (request, response, next) => {
      const name = (request.url ?? '').replace(/^\//, '').split('?')[0] ?? '';
      const file = files[name];
      if (!file) return next();
      response.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : 'application/gzip');
      createReadStream(file).pipe(response);
    });
  },
  generateBundle() {
    for (const [name, file] of Object.entries(files)) this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(file) });
  },
});
