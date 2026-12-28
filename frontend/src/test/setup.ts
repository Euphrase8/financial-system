import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';

// Every test starts on a device that has kept nothing.
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});
