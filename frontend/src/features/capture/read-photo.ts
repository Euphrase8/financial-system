import type { ReceiptLine } from './receipt';

/** Reads the text of a photo on this device. The program is loaded the first time it is used. */
export async function readPhoto(photo: File, onProgress: (part: number) => void): Promise<ReceiptLine[]> {
  const { createWorker, OEM } = await import('tesseract.js');
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    workerBlobURL: false,
    logger: ({ status, progress }) => status === 'recognizing text' && onProgress(progress),
  });
  try {
    const { data } = await worker.recognize(photo, {}, { blocks: true, text: false });
    return (data.blocks ?? []).flatMap(({ paragraphs }) => paragraphs.flatMap(({ lines }) => lines.map(({ text, confidence }) => ({ text, confidence }))));
  } finally {
    await worker.terminate();
  }
}
